"""
JSON file handling utilities
"""
import json
import os
from datetime import datetime
from typing import Dict, Any, Optional

class JSONHandler:
    @staticmethod
    def save_result(data: Dict[Any, Any], output_dir: str, filename: Optional[str] = None) -> str:
        """
        Save detection result to JSON file
        
        Args:
            data: Dictionary to save
            output_dir: Output directory
            filename: Optional custom filename
        
        Returns:
            Path to saved file
        """
        if filename is None:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"detection_{timestamp}.json"
        
        if not filename.endswith('.json'):
            filename += '.json'
        
        filepath = os.path.join(output_dir, filename)
        
        # Add metadata
        data['metadata'] = data.get('metadata', {})
        data['metadata']['saved_at'] = datetime.now().isoformat()
        data['metadata']['saved_to'] = filepath
        
        # Save to file
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        
        print(f"💾 Result saved to: {filepath}")
        return filepath
    
    @staticmethod
    def load_result(filepath: str) -> Dict:
        """Load result from JSON file"""
        with open(filepath, 'r', encoding='utf-8') as f:
            return json.load(f)
    
    @staticmethod
    def pretty_print(data: Dict):
        """Pretty print JSON data"""
        print(json.dumps(data, indent=2, ensure_ascii=False))