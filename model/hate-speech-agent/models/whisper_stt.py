"""
Faster-Whisper Speech-to-Text Module
Optimized for multilingual hate speech detection
"""
from faster_whisper import WhisperModel
import time
from typing import Dict, List, Optional

class FasterWhisperSTT:
    def __init__(self, model_size="base", device="cpu", compute_type="int8"):
        """
        Initialize Faster-Whisper model
        
        Args:
            model_size: tiny, base, small, medium, large-v2, large-v3
            device: cpu or cuda
            compute_type: int8, int16, float16, float32
        """
        print(f"🔄 Loading Faster-Whisper model: {model_size}")
        start_time = time.time()
        
        self.model = WhisperModel(
            model_size,
            device=device,
            compute_type=compute_type
        )
        
        self.model_size = model_size
        self.device = device
        
        load_time = time.time() - start_time
        print(f"✅ Faster-Whisper loaded in {load_time:.2f}s")
    
    def transcribe(self, audio_path: str, language: Optional[str] = None) -> Dict:
        """
        Transcribe audio file to text
        
        Args:
            audio_path: Path to audio file
            language: Language code (None for auto-detect)
        
        Returns:
            Dict with transcription results
        """
        print(f"🎙️  Transcribing: {audio_path}")
        start_time = time.time()
        
        # Transcribe with VAD (Voice Activity Detection)
        segments, info = self.model.transcribe(
            audio_path,
            language=language,
            beam_size=5,
            vad_filter=True,
            vad_parameters=dict(
                min_silence_duration_ms=500,
                threshold=0.5
            ),
            word_timestamps=True
        )
        
        # Collect all segments
        segments_list = []
        full_text = ""
        
        for segment in segments:
            segment_dict = {
                "id": segment.id,
                "start": round(segment.start, 2),
                "end": round(segment.end, 2),
                "text": segment.text.strip(),
                "confidence": round(segment.avg_logprob, 3)
            }
            
            segments_list.append(segment_dict)
            full_text += segment.text + " "
        
        transcription_time = time.time() - start_time
        
        result = {
            "text": full_text.strip(),
            "language": info.language,
            "language_probability": round(info.language_probability, 3),
            "duration": round(info.duration, 2),
            "segments": segments_list,
            "processing_time": round(transcription_time, 2),
            "real_time_factor": round(transcription_time / info.duration, 3) if info.duration > 0 else 0
        }
        
        print(f"✅ Transcription complete in {transcription_time:.2f}s")
        print(f"   Language: {info.language} ({info.language_probability:.2%})")
        print(f"   Text: {full_text[:100]}...")
        
        return result