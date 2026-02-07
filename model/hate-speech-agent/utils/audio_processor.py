"""
Audio preprocessing utilities with noise reduction
"""
import os
import numpy as np
from typing import Optional

# Try to import noise reduction
try:
    import noisereduce as nr
    NOISE_REDUCE_AVAILABLE = True
except ImportError:
    NOISE_REDUCE_AVAILABLE = False
    print("⚠️  Noise reduction not available. Install with: pip install noisereduce")

# Try to import audio libraries
try:
    from pydub import AudioSegment
    PYDUB_AVAILABLE = True
except ImportError:
    PYDUB_AVAILABLE = False

try:
    import soundfile as sf
    SOUNDFILE_AVAILABLE = True
except ImportError:
    SOUNDFILE_AVAILABLE = False


class AudioProcessor:
    @staticmethod
    def reduce_noise(audio_path: str, output_path: Optional[str] = None) -> str:
        """
        Reduce background noise from audio file
        
        Args:
            audio_path: Path to input audio file
            output_path: Path to output file (optional)
        
        Returns:
            Path to noise-reduced audio file
        """
        if not NOISE_REDUCE_AVAILABLE:
            print("⚠️  Noise reduction library not installed. Skipping noise reduction.")
            return audio_path
        
        if not SOUNDFILE_AVAILABLE:
            print("⚠️  Soundfile library not installed. Skipping noise reduction.")
            return audio_path
        
        try:
            print("🔇 Reducing noise...")
            
            # Load audio
            audio_data, sample_rate = sf.read(audio_path)
            
            # Reduce noise
            reduced_noise = nr.reduce_noise(
                y=audio_data,
                sr=sample_rate,
                stationary=True,  # True for constant noise (AC, fan)
                prop_decrease=1.0  # Maximum noise reduction
            )
            
            # Save to output file
            if output_path is None:
                base_name = os.path.splitext(audio_path)[0]
                output_path = f"{base_name}_clean.wav"
            
            sf.write(output_path, reduced_noise, sample_rate)
            
            print(f"✅ Noise reduced: {os.path.basename(output_path)}")
            return output_path
            
        except Exception as e:
            print(f"⚠️  Noise reduction failed: {e}")
            print("   Using original audio...")
            return audio_path
    
    @staticmethod
    def convert_to_wav(input_path: str, output_path: Optional[str] = None) -> str:
        """
        Convert audio to WAV format (required by Whisper)
        
        Args:
            input_path: Input audio file path
            output_path: Output WAV file path (optional)
        
        Returns:
            Path to converted WAV file
        """
        if not PYDUB_AVAILABLE:
            if not input_path.endswith('.wav'):
                raise ValueError("Only WAV files are supported. Install pydub and ffmpeg for format conversion.")
            return input_path
        
        if output_path is None:
            base_name = os.path.splitext(input_path)[0]
            output_path = f"{base_name}_converted.wav"
        
        print(f"🔄 Converting audio to WAV format...")
        
        # Load and convert
        audio = AudioSegment.from_file(input_path)
        audio = audio.set_channels(1)  # Mono
        audio = audio.set_frame_rate(16000)  # 16kHz
        
        # Export as WAV
        audio.export(output_path, format="wav")
        
        print(f"✅ Converted to: {output_path}")
        return output_path
    
    @staticmethod
    def preprocess_audio(audio_path: str, reduce_noise: bool = True) -> str:
        """
        Complete audio preprocessing pipeline
        
        Args:
            audio_path: Input audio file
            reduce_noise: Whether to apply noise reduction
        
        Returns:
            Path to preprocessed audio file
        """
        # Convert to WAV if needed
        if not audio_path.endswith('.wav'):
            audio_path = AudioProcessor.convert_to_wav(audio_path)
        
        # Apply noise reduction if enabled
        if reduce_noise and NOISE_REDUCE_AVAILABLE:
            audio_path = AudioProcessor.reduce_noise(audio_path)
        
        return audio_path
    
    @staticmethod
    def get_audio_duration(audio_path: str) -> float:
        """Get audio duration in seconds"""
        if PYDUB_AVAILABLE:
            audio = AudioSegment.from_file(audio_path)
            return len(audio) / 1000.0
        return 0.0
    
    @staticmethod
    def validate_audio_file(audio_path: str) -> bool:
        """Validate audio file"""
        if not os.path.exists(audio_path):
            return False
        
        supported_extensions = ['.wav', '.mp3', '.m4a', '.flac', '.ogg', '.mp4']
        ext = os.path.splitext(audio_path)[1].lower()
        
        return ext in supported_extensions