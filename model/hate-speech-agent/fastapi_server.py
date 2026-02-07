"""
FastAPI Server for Voice Detection Agent
Provides REST API for mobile app integration
"""
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict
import asyncio
import requests
import os
from datetime import datetime
import sounddevice as sd
from scipy.io.wavfile import write as write_wav

from config import Config
from models.whisper_stt import FasterWhisperSTT
from models.hate_detector import HateSpeechDetector
from utils.audio_processor import AudioProcessor

app = FastAPI(title="Voice Detection API", version="1.0.0")

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global agent instance
agent = None
monitoring_tasks = {}  # {child_id: task}

# Express.js backend URL (UPDATE THIS!)
EXPRESS_BACKEND_URL = "http://localhost:5000/api/voice-detection"


class StartMonitoringRequest(BaseModel):
    child_id: int
    child_name: str
    parent_id: int
    segment_duration: int = 60  # seconds
    family_code: str


class MonitoringStatus(BaseModel):
    child_id: int
    is_monitoring: bool
    started_at: Optional[str] = None
    segments_processed: int = 0
    detections: int = 0


@app.on_event("startup")
async def startup_event():
    """Initialize the agent on startup"""
    global agent
    print("🚀 Initializing Voice Detection Agent...")
    
    try:
        agent = VoiceDetectionAgent()
        print("✅ Agent initialized successfully")
    except Exception as e:
        print(f"❌ Failed to initialize agent: {e}")


class VoiceDetectionAgent:
    def __init__(self):
        """Initialize models"""
        self.whisper = FasterWhisperSTT(
            model_size=Config.WHISPER_MODEL_SIZE,
            device=Config.WHISPER_DEVICE,
            compute_type=Config.WHISPER_COMPUTE_TYPE
        )
        
        self.hate_detector = HateSpeechDetector(
            model_name=Config.HATE_SPEECH_MODEL,
            threshold=Config.HATE_SPEECH_THRESHOLD
        )
        
        self.audio_processor = AudioProcessor()
    
    async def monitor_continuously(
        self,
        child_id: int,
        child_name: str,
        parent_id: int,
        family_code: str,
        segment_duration: int = 60
    ):
        """
        Continuous monitoring for a child
        """
        print(f"🔴 Starting monitoring for child {child_name} (ID: {child_id})")
        
        segments_processed = 0
        detections_count = 0
        start_time = datetime.now()
        
        # Create monitoring directory
        monitoring_dir = os.path.join(Config.TEST_AUDIO_DIR, f"monitoring_child_{child_id}")
        os.makedirs(monitoring_dir, exist_ok=True)
        
        try:
            while monitoring_tasks.get(child_id) is not None:
                segment_start = datetime.now()
                segments_processed += 1
                
                print(f"[{segment_start.strftime('%H:%M:%S')}] Recording segment #{segments_processed}...")
                
                # Record audio segment
                sample_rate = 16000
                recording = sd.rec(
                    int(segment_duration * sample_rate),
                    samplerate=sample_rate,
                    channels=1,
                    dtype='int16'
                )
                sd.wait()
                
                # Save temporary file
                timestamp = segment_start.strftime("%Y%m%d_%H%M%S")
                temp_filename = f"segment_{timestamp}.wav"
                temp_path = os.path.join(monitoring_dir, temp_filename)
                write_wav(temp_path, sample_rate, recording)
                
                # Process audio
                try:
                    # Apply noise reduction
                    if Config.ENABLE_NOISE_REDUCTION:
                        clean_path = self.audio_processor.reduce_noise(temp_path)
                    else:
                        clean_path = temp_path
                    
                    # Transcribe
                    transcription_result = self.whisper.transcribe(clean_path)
                    text = transcription_result["text"]
                    
                    # Clean up noise-reduced file
                    if clean_path != temp_path and os.path.exists(clean_path):
                        os.remove(clean_path)
                    
                    if text and len(text.strip()) >= 3:
                        # Detect hate speech
                        detection_result = self.hate_detector.detect(text)
                        
                        if detection_result["is_hate_speech"]:
                            # HATE SPEECH DETECTED!
                            detections_count += 1
                            
                            print(f"🚨 HATE SPEECH DETECTED in segment #{segments_processed}")
                            print(f"   Text: {text[:100]}...")
                            print(f"   Severity: {detection_result['severity']}")
                            
                            # Save flagged audio
                            flagged_filename = f"FLAGGED_{timestamp}.wav"
                            flagged_path = os.path.join(monitoring_dir, flagged_filename)
                            os.rename(temp_path, flagged_path)
                            
                            # Send notification to backend
                            await self.send_detection_to_backend({
                                "child_id": child_id,
                                "child_name": child_name,
                                "parent_id": parent_id,
                                "family_code": family_code,
                                "message": text,
                                "severity": detection_result['severity'],
                                "confidence": detection_result['confidence'],
                                "categories": detection_result['categories'],
                                "audio_file": flagged_filename,
                                "detected_at": segment_start.isoformat(),
                                "source": "voice_detection"
                            })
                        else:
                            # Clean - delete audio
                            os.remove(temp_path)
                            print(f"✅ Clean segment #{segments_processed}")
                    else:
                        # No speech detected
                        os.remove(temp_path)
                        print(f"🔇 No speech in segment #{segments_processed}")
                
                except Exception as e:
                    print(f"❌ Error processing segment: {e}")
                    try:
                        os.remove(temp_path)
                    except:
                        pass
                
                # Update monitoring status
                monitoring_tasks[child_id] = {
                    "started_at": start_time.isoformat(),
                    "segments_processed": segments_processed,
                    "detections": detections_count
                }
                
                await asyncio.sleep(1)  # Brief pause between segments
        
        except Exception as e:
            print(f"❌ Monitoring error: {e}")
        finally:
            print(f"⏹️ Monitoring stopped for child {child_name}")
            if child_id in monitoring_tasks:
                del monitoring_tasks[child_id]
    
    async def send_detection_to_backend(self, detection_data: Dict):
        """Send detection to Express.js backend"""
        try:
            response = requests.post(
                f"{EXPRESS_BACKEND_URL}/detection",
                json=detection_data,
                timeout=10
            )
            if response.status_code == 200:
                print("✅ Detection sent to backend")
            else:
                print(f"⚠️ Backend returned status {response.status_code}")
        except Exception as e:
            print(f"❌ Failed to send detection to backend: {e}")


@app.get("/")
async def root():
    return {
        "message": "Voice Detection API",
        "status": "running",
        "version": "1.0.0"
    }


@app.post("/start-monitoring")
async def start_monitoring(request: StartMonitoringRequest, background_tasks: BackgroundTasks):
    """Start voice monitoring for a child"""
    
    if not agent:
        raise HTTPException(status_code=500, detail="Agent not initialized")
    
    child_id = request.child_id
    
    # Check if already monitoring
    if child_id in monitoring_tasks:
        return {
            "success": False,
            "message": f"Already monitoring child {request.child_name}"
        }
    
    # Initialize monitoring task
    monitoring_tasks[child_id] = {
        "started_at": datetime.now().isoformat(),
        "segments_processed": 0,
        "detections": 0
    }
    
    # Start monitoring in background
    background_tasks.add_task(
        agent.monitor_continuously,
        child_id=child_id,
        child_name=request.child_name,
        parent_id=request.parent_id,
        family_code=request.family_code,
        segment_duration=request.segment_duration
    )
    
    return {
        "success": True,
        "message": f"Started monitoring for {request.child_name}",
        "child_id": child_id,
        "started_at": monitoring_tasks[child_id]["started_at"]
    }


@app.post("/stop-monitoring/{child_id}")
async def stop_monitoring(child_id: int):
    """Stop voice monitoring for a child"""
    
    if child_id not in monitoring_tasks:
        return {
            "success": False,
            "message": "Child is not being monitored"
        }
    
    # Remove task to stop monitoring
    del monitoring_tasks[child_id]
    
    return {
        "success": True,
        "message": "Monitoring stopped",
        "child_id": child_id
    }


@app.get("/monitoring-status/{child_id}")
async def get_monitoring_status(child_id: int):
    """Get monitoring status for a child"""
    
    if child_id not in monitoring_tasks:
        return {
            "is_monitoring": False,
            "child_id": child_id
        }
    
    task_info = monitoring_tasks[child_id]
    
    return {
        "is_monitoring": True,
        "child_id": child_id,
        "started_at": task_info["started_at"],
        "segments_processed": task_info["segments_processed"],
        "detections": task_info["detections"]
    }


@app.get("/monitoring-status")
async def get_all_monitoring_status():
    """Get all active monitoring sessions"""
    
    return {
        "active_sessions": len(monitoring_tasks),
        "sessions": [
            {
                "child_id": child_id,
                "started_at": info["started_at"],
                "segments_processed": info["segments_processed"],
                "detections": info["detections"]
            }
            for child_id, info in monitoring_tasks.items()
        ]
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)