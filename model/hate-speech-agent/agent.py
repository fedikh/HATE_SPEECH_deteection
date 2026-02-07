"""
Main Hate Speech Detection Agent
Combines Faster-Whisper STT + Hate Speech Detection
WITH REAL-TIME RECORDING, CONTINUOUS MONITORING, AND NOISE REDUCTION
"""
import os
import sys
import wave
import json
import numpy as np
from typing import Dict, Optional
from datetime import datetime

from config import Config
from models.whisper_stt import FasterWhisperSTT
from models.hate_detector import HateSpeechDetector
from utils.audio_processor import AudioProcessor
from utils.json_handler import JSONHandler

# Import for real-time recording
try:
    import sounddevice as sd
    from scipy.io.wavfile import write as write_wav
    RECORDING_AVAILABLE = True
except ImportError:
    RECORDING_AVAILABLE = False
    print("⚠️  Real-time recording not available. Install with: pip install sounddevice scipy")


class HateSpeechAgent:
    def __init__(self):
        """Initialize the hate speech detection agent"""
        print("=" * 70)
        print("🤖 HATE SPEECH DETECTION AGENT")
        print("=" * 70)
        print()
        
        # Initialize components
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
        self.json_handler = JSONHandler()
        
        # Show noise reduction status
        if Config.ENABLE_NOISE_REDUCTION:
            print("🔇 Noise reduction: ENABLED")
        else:
            print("🔊 Noise reduction: DISABLED")
        
        print()
        print("✅ Agent initialized successfully!")
        print("=" * 70)
        print()
    
    def record_and_analyze(self, duration: int = 5, save_recording: bool = True) -> Dict:
        """
        🎤 REAL-TIME: Record audio from microphone and analyze
        
        Args:
            duration: Recording duration in seconds
            save_recording: Whether to save the recording file
        
        Returns:
            Analysis results
        """
        if not RECORDING_AVAILABLE:
            print("❌ Recording not available. Install dependencies:")
            print("   pip install sounddevice scipy")
            return {"error": "Recording dependencies not installed"}
        
        print("\n" + "=" * 70)
        print("🎤 REAL-TIME RECORDING MODE")
        print("=" * 70)
        print(f"\n⏱️  Recording for {duration} seconds...")
        print("🔴 Speak now!")
        print()
        
        # Recording parameters
        sample_rate = 16000  # 16kHz for Whisper
        channels = 1  # Mono
        
        try:
            # Record audio
            recording = sd.rec(
                int(duration * sample_rate),
                samplerate=sample_rate,
                channels=channels,
                dtype='int16'
            )
            sd.wait()  # Wait until recording is finished
            
            print("✅ Recording complete!")
            
            # Save recording to temporary file
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            temp_filename = f"recording_{timestamp}.wav"
            temp_path = os.path.join(Config.TEST_AUDIO_DIR, temp_filename)
            
            # Save as WAV file
            write_wav(temp_path, sample_rate, recording)
            print(f"💾 Saved to: {temp_filename}")
            
            # Process the recording
            result = self.process_audio(temp_path, save_json=True)
            
            # Delete temporary file if not saving
            if not save_recording:
                try:
                    os.remove(temp_path)
                    print(f"🗑️  Temporary recording deleted")
                except:
                    pass
            
            return result
            
        except Exception as e:
            print(f"❌ Recording error: {e}")
            return {"error": str(e)}
    
    def interactive_recording_mode(self):
        """
        🎮 INTERACTIVE MODE: Continuous recording sessions
        """
        if not RECORDING_AVAILABLE:
            print("❌ Recording not available. Install dependencies:")
            print("   pip install sounddevice scipy")
            return
        
        print("\n" + "=" * 70)
        print("🎮 INTERACTIVE RECORDING MODE")
        print("=" * 70)
        print("\nCommands:")
        print("  'record' or 'r' - Start recording")
        print("  'quit' or 'q'   - Exit")
        print("=" * 70)
        
        while True:
            print("\n")
            command = input("💬 Enter command (record/quit): ").strip().lower()
            
            if command in ['quit', 'q', 'exit']:
                print("\n👋 Goodbye!")
                break
            
            elif command in ['record', 'r', '']:
                # Ask for duration
                duration_input = input("⏱️  Recording duration in seconds (default 5): ").strip()
                
                try:
                    duration = int(duration_input) if duration_input else 5
                    duration = max(1, min(duration, 60))  # Between 1-60 seconds
                except:
                    duration = 5
                
                # Ask to save
                save_input = input("💾 Save recording? (y/n, default n): ").strip().lower()
                save_recording = save_input in ['y', 'yes']
                
                # Record and analyze
                result = self.record_and_analyze(duration, save_recording)
                
                # Ask to continue
                print("\n" + "─" * 70)
                continue_input = input("🔄 Record another? (y/n): ").strip().lower()
                if continue_input not in ['y', 'yes', '']:
                    print("\n👋 Goodbye!")
                    break
            
            else:
                print("❌ Invalid command. Use 'record' or 'quit'")
    
    def continuous_monitoring(self, chunk_duration: int = 60, 
                            save_all_audio: bool = False,
                            alert_sound: bool = True):
        """
        🔴 CONTINUOUS MONITORING MODE
        Records and analyzes in chunks for hours/days
        
        Args:
            chunk_duration: Duration of each recording chunk in seconds (30-120 recommended)
            save_all_audio: Save all audio or only flagged incidents
            alert_sound: Play sound alert when hate speech detected
        
        Use Case: Classroom monitoring, parental supervision, etc.
        """
        if not RECORDING_AVAILABLE:
            print("❌ Recording not available. Install: pip install sounddevice scipy")
            return
        
        print("\n" + "=" * 70)
        print("🔴 CONTINUOUS MONITORING MODE")
        print("=" * 70)
        print("\n⚠️  LEGAL WARNING:")
        print("   - Ensure you have consent from all parties being recorded")
        print("   - Comply with local privacy and recording laws")
        print("   - Inform people they are being monitored")
        print("\n" + "=" * 70)
        
        consent = input("\nI have legal consent to record (yes/no): ").strip().lower()
        if consent != 'yes':
            print("❌ Monitoring cancelled. Obtain proper consent first.")
            return
        
        print("\n" + "=" * 70)
        print("MONITORING SETTINGS")
        print("=" * 70)
        print(f"📊 Chunk Duration: {chunk_duration} seconds")
        print(f"💾 Save All Audio: {'Yes' if save_all_audio else 'No (only flagged)'}")
        print(f"🔔 Alert Sound: {'Yes' if alert_sound else 'No'}")
        print(f"🔇 Noise Reduction: {'Enabled' if Config.ENABLE_NOISE_REDUCTION else 'Disabled'}")
        print("\n📂 Recordings saved to: test_audio/monitoring/")
        print("📄 Results saved to: results/")
        print("\n⌨️  Press Ctrl+C to stop monitoring")
        print("=" * 70)
        
        input("\nPress ENTER to start monitoring...")
        
        # Create monitoring directory
        monitoring_dir = os.path.join(Config.TEST_AUDIO_DIR, "monitoring")
        os.makedirs(monitoring_dir, exist_ok=True)
        
        # Statistics
        total_chunks = 0
        hate_detections = 0
        start_monitoring_time = datetime.now()
        
        print("\n🔴 MONITORING ACTIVE...")
        print("─" * 70)
        
        try:
            while True:
                chunk_start_time = datetime.now()
                total_chunks += 1
                
                print(f"\n[{chunk_start_time.strftime('%H:%M:%S')}] Recording chunk #{total_chunks}...")
                
                # Recording parameters
                sample_rate = 16000
                channels = 1
                
                # Record chunk
                recording = sd.rec(
                    int(chunk_duration * sample_rate),
                    samplerate=sample_rate,
                    channels=channels,
                    dtype='int16'
                )
                sd.wait()
                
                # Save to temporary file
                timestamp = chunk_start_time.strftime("%Y%m%d_%H%M%S")
                temp_filename = f"chunk_{timestamp}.wav"
                temp_path = os.path.join(monitoring_dir, temp_filename)
                
                write_wav(temp_path, sample_rate, recording)
                
                # Process the chunk
                print(f"[{datetime.now().strftime('%H:%M:%S')}] Analyzing...")
                
                try:
                    result = self.process_audio(temp_path, save_json=False)
                    
                    # Check if hate speech detected
                    if result.get("hate_speech_detection", {}).get("is_hate_speech", False):
                        hate_detections += 1
                        
                        detection = result["hate_speech_detection"]
                        trans = result["transcription"]
                        
                        # ALERT!
                        print("\n" + "🚨" * 35)
                        print("🚨 HATE SPEECH DETECTED!")
                        print("🚨" * 35)
                        print(f"⏰ Time: {chunk_start_time.strftime('%Y-%m-%d %H:%M:%S')}")
                        print(f"📝 Text: {trans['text'][:100]}...")
                        print(f"🔴 Severity: {detection['severity'].upper()}")
                        print(f"📊 Confidence: {detection['confidence']:.1%}")
                        print(f"🏷️  Categories: {', '.join(detection['categories'])}")
                        print("🚨" * 35)
                        
                        # Play alert sound
                        if alert_sound:
                            try:
                                import winsound
                                winsound.Beep(1000, 500)  # 1000Hz for 500ms
                            except:
                                print("🔔 ALERT!")
                        
                        # Save this chunk permanently
                        flagged_filename = f"FLAGGED_{timestamp}.wav"
                        flagged_path = os.path.join(monitoring_dir, flagged_filename)
                        os.rename(temp_path, flagged_path)
                        
                        # Save detailed JSON report
                        self.json_handler.save_result(
                            result,
                            Config.RESULTS_DIR,
                            f"FLAGGED_{timestamp}.json"
                        )
                        
                        print(f"💾 Flagged audio saved: {flagged_filename}")
                        
                    else:
                        # No hate speech - clean
                        print(f"[{datetime.now().strftime('%H:%M:%S')}] ✅ Clean (No hate speech detected)")
                        
                        # Delete audio if not saving all
                        if not save_all_audio:
                            os.remove(temp_path)
                        else:
                            print(f"💾 Saved: {temp_filename}")
                
                except Exception as e:
                    print(f"❌ Processing error: {e}")
                    # Delete problematic file
                    try:
                        os.remove(temp_path)
                    except:
                        pass
                
                # Print statistics every 10 chunks
                if total_chunks % 10 == 0:
                    elapsed = (datetime.now() - start_monitoring_time).total_seconds()
                    elapsed_hours = elapsed / 3600
                    
                    print("\n" + "─" * 70)
                    print("📊 MONITORING STATISTICS")
                    print("─" * 70)
                    print(f"⏱️  Running Time: {elapsed_hours:.2f} hours")
                    print(f"📦 Total Chunks: {total_chunks}")
                    print(f"🚨 Hate Detections: {hate_detections}")
                    print(f"📊 Detection Rate: {(hate_detections/total_chunks)*100:.1f}%")
                    print("─" * 70)
        
        except KeyboardInterrupt:
            print("\n\n" + "=" * 70)
            print("⏹️  MONITORING STOPPED")
            print("=" * 70)
            
            elapsed = (datetime.now() - start_monitoring_time).total_seconds()
            elapsed_hours = elapsed / 3600
            
            print("\n📊 FINAL STATISTICS:")
            print(f"⏱️  Total Time: {elapsed_hours:.2f} hours")
            print(f"📦 Total Chunks: {total_chunks}")
            print(f"🚨 Hate Detections: {hate_detections}")
            if total_chunks > 0:
                print(f"📊 Detection Rate: {(hate_detections/total_chunks)*100:.1f}%")
            print(f"\n📂 Flagged recordings: test_audio/monitoring/FLAGGED_*.wav")
            print(f"📄 Reports: results/FLAGGED_*.json")
            print("\n" + "=" * 70)
    
    def review_monitoring_logs(self):
        """
        📋 Review flagged incidents from monitoring
        """
        monitoring_dir = os.path.join(Config.TEST_AUDIO_DIR, "monitoring")
        
        if not os.path.exists(monitoring_dir):
            print("❌ No monitoring data found")
            return
        
        # Find all flagged files
        flagged_files = [f for f in os.listdir(monitoring_dir) if f.startswith("FLAGGED_")]
        
        if not flagged_files:
            print("✅ No hate speech incidents detected")
            return
        
        print("\n" + "=" * 70)
        print(f"🚨 FLAGGED INCIDENTS: {len(flagged_files)}")
        print("=" * 70)
        
        # Load corresponding JSON reports
        for i, audio_file in enumerate(sorted(flagged_files), 1):
            timestamp = audio_file.replace("FLAGGED_", "").replace(".wav", "")
            json_file = f"FLAGGED_{timestamp}.json"
            json_path = os.path.join(Config.RESULTS_DIR, json_file)
            
            if os.path.exists(json_path):
                with open(json_path, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                
                detection = data["hate_speech_detection"]
                trans = data["transcription"]
                processed_at = data["metadata"]["processed_at"]
                
                print(f"\n{i}. Incident #{i}")
                print(f"   Time: {processed_at}")
                print(f"   Text: {trans['text'][:80]}...")
                print(f"   Severity: {detection['severity'].upper()}")
                print(f"   Confidence: {detection['confidence']:.1%}")
                print(f"   Categories: {', '.join(detection['categories'])}")
                print(f"   Audio: {audio_file}")
        
        print("\n" + "=" * 70)
    
    def process_audio(self, audio_path: str, save_json: bool = True, 
                     output_filename: Optional[str] = None) -> Dict:
        """
        Process audio file through complete pipeline with noise reduction
        
        Args:
            audio_path: Path to audio file
            save_json: Whether to save results to JSON
            output_filename: Custom output filename
        
        Returns:
            Complete analysis results
        """
        print()
        print("=" * 70)
        print(f"📂 PROCESSING AUDIO: {os.path.basename(audio_path)}")
        print("=" * 70)
        
        start_time = datetime.now()
        
        # Validate audio file
        if not self.audio_processor.validate_audio_file(audio_path):
            error_msg = f"❌ Invalid audio file: {audio_path}"
            print(error_msg)
            return {"error": error_msg}
        
        # Preprocess audio (convert + noise reduction)
        audio_path = self.audio_processor.preprocess_audio(
            audio_path, 
            reduce_noise=Config.ENABLE_NOISE_REDUCTION
        )
        
        # STEP 1: Speech-to-Text
        print()
        print("─" * 70)
        print("STEP 1: SPEECH-TO-TEXT (Faster-Whisper)")
        print("─" * 70)
        transcription_result = self.whisper.transcribe(audio_path)
        
        text = transcription_result["text"]
        
        # STEP 2: Hate Speech Detection
        print()
        print("─" * 70)
        print("STEP 2: HATE SPEECH DETECTION")
        print("─" * 70)
        
        if not text or len(text.strip()) < 3:
            print("⚠️  No speech detected in audio")
            detection_result = {
                "is_hate_speech": False,
                "confidence": 0.0,
                "severity": "none",
                "categories": [],
                "guidance": "No speech detected",
                "text_analyzed": "",
                "processing_time": 0.0,
                "all_predictions": []
            }
        else:
            detection_result = self.hate_detector.detect(text)
        
        # STEP 3: Combine Results
        print()
        print("─" * 70)
        print("STEP 3: GENERATING REPORT")
        print("─" * 70)
        
        end_time = datetime.now()
        total_time = (end_time - start_time).total_seconds()
        
        final_result = {
            "audio_file": os.path.basename(audio_path),
            "audio_full_path": os.path.abspath(audio_path),
            "audio_duration": transcription_result.get("duration", 0),
            
            "transcription": {
                "text": transcription_result["text"],
                "language": transcription_result["language"],
                "language_probability": transcription_result["language_probability"],
                "segments": transcription_result["segments"],
                "processing_time": transcription_result["processing_time"]
            },
            
            "hate_speech_detection": {
                "is_hate_speech": detection_result["is_hate_speech"],
                "confidence": detection_result["confidence"],
                "primary_label": detection_result["primary_label"],
                "severity": detection_result["severity"],
                "categories": detection_result["categories"],
                "all_predictions": detection_result.get("all_predictions", []),
                "processing_time": detection_result["processing_time"]
            },
            
            "guidance": detection_result["guidance"],
            
            "metadata": {
                "processed_at": start_time.isoformat(),
                "total_processing_time": round(total_time, 2),
                "whisper_model": Config.WHISPER_MODEL_SIZE,
                "hate_speech_model": Config.HATE_SPEECH_MODEL,
                "threshold": Config.HATE_SPEECH_THRESHOLD,
                "noise_reduction_applied": Config.ENABLE_NOISE_REDUCTION
            }
        }
        
        # Print summary
        self._print_summary(final_result)
        
        # Save to JSON
        if save_json:
            self.json_handler.save_result(
                final_result,
                Config.RESULTS_DIR,
                output_filename
            )
        
        return final_result
    
    def process_text(self, text: str, save_json: bool = True) -> Dict:
        """
        Process text directly (skip speech-to-text)
        
        Args:
            text: Text to analyze
            save_json: Whether to save results
        
        Returns:
            Analysis results
        """
        print()
        print("=" * 70)
        print(f"📝 PROCESSING TEXT")
        print("=" * 70)
        print(f"Text: {text[:100]}...")
        print()
        
        start_time = datetime.now()
        
        detection_result = self.hate_detector.detect(text)
        
        end_time = datetime.now()
        total_time = (end_time - start_time).total_seconds()
        
        final_result = {
            "input_text": text,
            "hate_speech_detection": {
                "is_hate_speech": detection_result["is_hate_speech"],
                "confidence": detection_result["confidence"],
                "primary_label": detection_result["primary_label"],
                "severity": detection_result["severity"],
                "categories": detection_result["categories"],
                "all_predictions": detection_result.get("all_predictions", [])
            },
            "guidance": detection_result["guidance"],
            "metadata": {
                "processed_at": start_time.isoformat(),
                "total_processing_time": round(total_time, 2),
                "hate_speech_model": Config.HATE_SPEECH_MODEL
            }
        }
        
        self._print_summary(final_result)
        
        if save_json:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            self.json_handler.save_result(
                final_result,
                Config.RESULTS_DIR,
                f"text_analysis_{timestamp}.json"
            )
        
        return final_result
    
    def _print_summary(self, result: Dict):
        """Print formatted summary"""
        print()
        print("=" * 70)
        print("📊 ANALYSIS SUMMARY")
        print("=" * 70)
        
        # Transcription
        if "transcription" in result:
            trans = result["transcription"]
            print(f"\n🎙️  TRANSCRIPTION:")
            print(f"   Text: {trans['text'][:80]}...")
            print(f"   Language: {trans['language']}")
            print(f"   Duration: {result.get('audio_duration', 0):.2f}s")
        
        # Detection
        detection = result["hate_speech_detection"]
        print(f"\n🛡️  HATE SPEECH DETECTION:")
        
        if detection['is_hate_speech']:
            print(f"   Status: ⚠️  DETECTED")
            print(f"   Confidence: {detection['confidence']:.2%}")
            print(f"   Severity: {detection['severity'].upper()}")
            print(f"   Categories: {', '.join(detection['categories'])}")
        else:
            print(f"   Status: ✅ NOT DETECTED")
        
        # Timing
        print(f"\n⏱️  PERFORMANCE:")
        print(f"   Total Time: {result['metadata']['total_processing_time']:.2f}s")
        
        # Noise reduction status
        if result['metadata'].get('noise_reduction_applied'):
            print(f"   Noise Reduction: ✅ Applied")
        
        print()
        print("=" * 70)
        print()


def main():
    """Main function with menu"""
    
    # Initialize agent
    agent = HateSpeechAgent()
    
    # Show menu
    print("\n" + "=" * 70)
    print("🎯 SELECT MODE")
    print("=" * 70)
    print("\n1. 🔴 Continuous Recording (Auto-detects hate speech)")
    print("2. 🎤 Single Recording (Record once and analyze)")
    print("3. 🎮 Interactive Mode (Multiple manual recordings)")
    print("4. 📂 Process Audio Files (From test_audio folder)")
    print("5. 📋 Review Monitoring Logs (View flagged incidents)")
    print("6. ❌ Exit")
    print("\n" + "=" * 70)
    
    choice = input("\nSelect option (1-6): ").strip()
    
    if choice == "1":
        # Continuous recording mode
        print("\n🔴 CONTINUOUS RECORDING MODE")
        print("─" * 70)
        print("\nThis mode will:")
        print("  ✓ Record continuously in segments")
        print("  ✓ Analyze each segment automatically")
        print("  ✓ Apply noise reduction (if enabled)")
        print("  ✓ Only save audio with hate speech detected")
        print("  ✓ Run until you press Ctrl+C")
        print("\n⌨️  Press Ctrl+C at any time to stop")
        print("─" * 70)
        
        # Simplified settings
        chunk_input = input("\n⏱️  Segment duration in seconds (30-120, default 60): ").strip()
        try:
            chunk_duration = int(chunk_input) if chunk_input else 60
            chunk_duration = max(30, min(chunk_duration, 120))
        except:
            chunk_duration = 60
        
        save_all = input("💾 Save all audio or only flagged? (all/flagged, default flagged): ").strip().lower()
        save_all_audio = save_all == "all"
        
        alert = input("🔔 Play alert sound on detection? (y/n, default y): ").strip().lower()
        alert_sound = alert != "n"
        
        # Start continuous recording
        if not RECORDING_AVAILABLE:
            print("❌ Recording not available. Install: pip install sounddevice scipy")
            return
        
        print("\n" + "=" * 70)
        print("🔴 STARTING CONTINUOUS RECORDING")
        print("=" * 70)
        print(f"📊 Segment Duration: {chunk_duration} seconds")
        print(f"💾 Save Mode: {'All audio' if save_all_audio else 'Flagged only'}")
        print(f"🔔 Alert Sound: {'Enabled' if alert_sound else 'Disabled'}")
        print(f"🔇 Noise Reduction: {'Enabled' if Config.ENABLE_NOISE_REDUCTION else 'Disabled'}")
        print("\n📂 Flagged audio: test_audio/monitoring/FLAGGED_*.wav")
        print("📄 Reports: results/FLAGGED_*.json")
        print("\n⌨️  Press Ctrl+C to stop")
        print("=" * 70)
        
        input("\nPress ENTER to start recording...")
        
        # Create monitoring directory
        monitoring_dir = os.path.join(Config.TEST_AUDIO_DIR, "monitoring")
        os.makedirs(monitoring_dir, exist_ok=True)
        
        # Statistics
        total_segments = 0
        hate_detections = 0
        start_time = datetime.now()
        
        print("\n🔴 RECORDING ACTIVE...")
        print("─" * 70)
        
        try:
            while True:
                segment_start_time = datetime.now()
                total_segments += 1
                
                print(f"\n[{segment_start_time.strftime('%H:%M:%S')}] 🔴 Recording segment #{total_segments} ({chunk_duration}s)...")
                
                # Recording parameters
                sample_rate = 16000
                channels = 1
                
                # Record segment
                recording = sd.rec(
                    int(chunk_duration * sample_rate),
                    samplerate=sample_rate,
                    channels=channels,
                    dtype='int16'
                )
                sd.wait()
                
                # Save to temporary file
                timestamp = segment_start_time.strftime("%Y%m%d_%H%M%S")
                temp_filename = f"segment_{timestamp}.wav"
                temp_path = os.path.join(monitoring_dir, temp_filename)
                
                write_wav(temp_path, sample_rate, recording)
                
                # Process the segment
                print(f"[{datetime.now().strftime('%H:%M:%S')}] 🔍 Analyzing...")
                
                try:
                    # Apply noise reduction if enabled
                    if Config.ENABLE_NOISE_REDUCTION:
                        print(f"[{datetime.now().strftime('%H:%M:%S')}] 🔇 Reducing noise...")
                        clean_path = agent.audio_processor.reduce_noise(temp_path)
                    else:
                        clean_path = temp_path
                    
                    # Transcribe
                    transcription_result = agent.whisper.transcribe(clean_path)
                    text = transcription_result["text"]
                    
                    # Clean up noise-reduced file if temporary
                    if clean_path != temp_path and os.path.exists(clean_path):
                        try:
                            os.remove(clean_path)
                        except:
                            pass
                    
                    if text and len(text.strip()) >= 3:
                        # Detect hate speech
                        detection_result = agent.hate_detector.detect(text)
                        
                        if detection_result["is_hate_speech"]:
                            # HATE SPEECH DETECTED!
                            hate_detections += 1
                            
                            print("\n" + "🚨" * 35)
                            print("🚨 HATE SPEECH DETECTED!")
                            print("🚨" * 35)
                            print(f"⏰ Time: {segment_start_time.strftime('%Y-%m-%d %H:%M:%S')}")
                            print(f"📝 Text: {text[:100]}...")
                            print(f"🔴 Severity: {detection_result['severity'].upper()}")
                            print(f"📊 Confidence: {detection_result['confidence']:.1%}")
                            print(f"🏷️  Categories: {', '.join(detection_result['categories'])}")
                            print("🚨" * 35)
                            
                            # Play alert sound
                            if alert_sound:
                                try:
                                    import winsound
                                    winsound.Beep(1000, 500)
                                except:
                                    print("🔔 ALERT!")
                            
                            # Save flagged audio permanently
                            flagged_filename = f"FLAGGED_{timestamp}.wav"
                            flagged_path = os.path.join(monitoring_dir, flagged_filename)
                            os.rename(temp_path, flagged_path)
                            
                            # Save detailed report
                            full_result = {
                                "audio_file": flagged_filename,
                                "audio_full_path": flagged_path,
                                "transcription": {
                                    "text": text,
                                    "language": transcription_result["language"],
                                    "language_probability": transcription_result["language_probability"]
                                },
                                "hate_speech_detection": {
                                    "is_hate_speech": True,
                                    "confidence": detection_result["confidence"],
                                    "severity": detection_result["severity"],
                                    "categories": detection_result["categories"],
                                    "all_predictions": detection_result.get("all_predictions", [])
                                },
                                "guidance": detection_result["guidance"],
                                "metadata": {
                                    "processed_at": segment_start_time.isoformat(),
                                    "segment_number": total_segments,
                                    "noise_reduction_applied": Config.ENABLE_NOISE_REDUCTION
                                }
                            }
                            
                            agent.json_handler.save_result(
                                full_result,
                                Config.RESULTS_DIR,
                                f"FLAGGED_{timestamp}.json"
                            )
                            
                            print(f"💾 Saved: {flagged_filename}")
                        
                        else:
                            # Clean - no hate speech
                            print(f"[{datetime.now().strftime('%H:%M:%S')}] ✅ Clean: \"{text[:50]}...\"")
                            
                            # Delete if not saving all
                            if not save_all_audio:
                                os.remove(temp_path)
                            else:
                                print(f"💾 Saved: {temp_filename}")
                    
                    else:
                        # No speech detected
                        print(f"[{datetime.now().strftime('%H:%M:%S')}] 🔇 No speech detected")
                        if not save_all_audio:
                            os.remove(temp_path)
                
                except Exception as e:
                    print(f"❌ Error: {e}")
                    try:
                        os.remove(temp_path)
                    except:
                        pass
                
                # Print statistics every 10 segments
                if total_segments % 10 == 0:
                    elapsed = (datetime.now() - start_time).total_seconds()
                    elapsed_hours = elapsed / 3600
                    
                    print("\n" + "─" * 70)
                    print("📊 STATISTICS")
                    print("─" * 70)
                    print(f"⏱️  Running: {elapsed_hours:.2f} hours")
                    print(f"📦 Segments: {total_segments}")
                    print(f"🚨 Detections: {hate_detections}")
                    if total_segments > 0:
                        print(f"📊 Rate: {(hate_detections/total_segments)*100:.1f}%")
                    print("─" * 70)
        
        except KeyboardInterrupt:
            print("\n\n" + "=" * 70)
            print("⏹️  RECORDING STOPPED")
            print("=" * 70)
            
            elapsed = (datetime.now() - start_time).total_seconds()
            elapsed_hours = elapsed / 3600
            
            print("\n📊 FINAL STATISTICS:")
            print(f"⏱️  Total Time: {elapsed_hours:.2f} hours ({elapsed/60:.1f} minutes)")
            print(f"📦 Total Segments: {total_segments}")
            print(f"🚨 Hate Speech Detections: {hate_detections}")
            if total_segments > 0:
                print(f"📊 Detection Rate: {(hate_detections/total_segments)*100:.1f}%")
            print(f"\n📂 Flagged recordings: test_audio/monitoring/FLAGGED_*.wav")
            print(f"📄 Reports: results/FLAGGED_*.json")
            print("\n" + "=" * 70)
    
    elif choice == "2":
        # Single recording (one-time)
        print("\n🎤 SINGLE RECORDING MODE")
        duration_input = input("⏱️  Recording duration in seconds (default 5): ").strip()
        
        try:
            duration = int(duration_input) if duration_input else 5
            duration = max(1, min(duration, 60))
        except:
            duration = 5
        
        agent.record_and_analyze(duration, save_recording=True)
    
    elif choice == "3":
        # Interactive mode (manual multiple recordings)
        agent.interactive_recording_mode()
    
    elif choice == "4":
        # Process files from test_audio folder
        test_audio_dir = Config.TEST_AUDIO_DIR
        audio_files = [f for f in os.listdir(test_audio_dir) 
                       if f.endswith('.wav') or f.endswith('.ogg') or f.endswith('.mp3')]
        
        if not audio_files:
            print("\n" + "="*70)
            print("⚠️  NO AUDIO FILES FOUND")
            print("="*70)
            print(f"\nPlease add audio files to: {test_audio_dir}")
            return
        
        print("\n" + "="*70)
        print(f"🎤 FOUND {len(audio_files)} AUDIO FILE(S)")
        print("="*70)
        
        for i, filename in enumerate(audio_files, 1):
            print(f"{i}. {filename}")
        
        print("\n" + "="*70)
        print("PROCESSING ALL AUDIO FILES")
        print("="*70)
        
        for i, filename in enumerate(audio_files, 1):
            audio_path = os.path.join(test_audio_dir, filename)
            
            print(f"\n\n{'#'*70}")
            print(f"# FILE {i}/{len(audio_files)}")
            print(f"{'#'*70}")
            
            try:
                result = agent.process_audio(audio_path, save_json=True)
            except Exception as e:
                print(f"\n❌ Error processing {filename}: {e}")
                continue
        
        print("\n\n" + "="*70)
        print("✅ ALL AUDIO FILES PROCESSED!")
        print("="*70)
        print(f"\n📂 Results saved to: {os.path.abspath(Config.RESULTS_DIR)}")
    
    elif choice == "5":
        # Review monitoring logs
        agent.review_monitoring_logs()
    
    elif choice == "6":
        print("\n👋 Goodbye!")
    
    else:
        print("\n❌ Invalid option")


if __name__ == "__main__":
    main()