"""
Configuration for Hate Speech Detection Agent
"""
import os

class Config:
    # ===== MODEL CONFIGURATIONS =====
    
    # Faster-Whisper Settings
    WHISPER_MODEL_SIZE = "base"  # Options: tiny, base, small, medium, large-v2, large-v3
    WHISPER_DEVICE = "cpu"       # Options: cpu, cuda
    WHISPER_COMPUTE_TYPE = "int8"  # Options: int8, int16, float16, float32
    
    # Hate Speech Model Settings
    HATE_SPEECH_MODEL = "facebook/roberta-hate-speech-dynabench-r4-target"
    # Alternative multilingual model (uncomment to use):
    # HATE_SPEECH_MODEL = "cardiffnlp/twitter-roberta-base-hate-multilingial-latest"
    
    # Detection Threshold
    HATE_SPEECH_THRESHOLD = 0.6  # Confidence threshold (0.0 to 1.0)
    
    # ===== AUDIO PROCESSING SETTINGS =====
    SAMPLE_RATE = 16000
    SUPPORTED_FORMATS = [".wav", ".mp3", ".m4a", ".flac", ".ogg", ".mp4"]
    
    # Noise Reduction Settings (NEW!)
    ENABLE_NOISE_REDUCTION = True  # Enable noise cancellation
    NOISE_REDUCE_STATIONARY = True  # Reduce stationary noise (fan, AC, etc.)
    NOISE_REDUCE_PROP_DECREASE = 1.0  # How much to reduce noise (0.0-1.0, 1.0 = max reduction)
    
    # ===== DIRECTORIES =====
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    RESULTS_DIR = os.path.join(BASE_DIR, "results")
    TEST_AUDIO_DIR = os.path.join(BASE_DIR, "test_audio")
    
    # ===== AUTO-CREATE DIRECTORIES =====
    @staticmethod
    def init_directories():
        os.makedirs(Config.RESULTS_DIR, exist_ok=True)
        os.makedirs(Config.TEST_AUDIO_DIR, exist_ok=True)

# Initialize directories on import
Config.init_directories()