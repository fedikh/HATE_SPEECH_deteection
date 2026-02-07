"""
Hate Speech Detection using Transformer Models
Multilingual support with XLM-RoBERTa
"""
from transformers import AutoTokenizer, AutoModelForSequenceClassification, pipeline
import torch
import time
from typing import Dict, List

class HateSpeechDetector:
    def __init__(self, model_name="facebook/roberta-hate-speech-dynabench-r4-target", threshold=0.6):
        """
        Initialize hate speech detection model
        
        Args:
            model_name: HuggingFace model name
            threshold: Confidence threshold (0.0 to 1.0)
        """
        print(f"🔄 Loading hate speech model: {model_name}")
        start_time = time.time()
        
        self.model_name = model_name
        self.threshold = threshold
        
        # Load tokenizer and model
        self.tokenizer = AutoTokenizer.from_pretrained(model_name)
        self.model = AutoModelForSequenceClassification.from_pretrained(model_name)
        
        # Use GPU if available
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.model.to(self.device)
        self.model.eval()
        
        # Create classification pipeline
        self.classifier = pipeline(
            "text-classification",
            model=self.model,
            tokenizer=self.tokenizer,
            device=0 if self.device == "cuda" else -1,
            top_k=None
        )
        
        load_time = time.time() - start_time
        print(f"✅ Hate speech model loaded in {load_time:.2f}s on {self.device}")
    
    def detect(self, text: str) -> Dict:
        """
        Detect hate speech in text
        
        Args:
            text: Text to analyze
        
        Returns:
            Detection results dictionary
        """
        if not text or len(text.strip()) < 3:
            return self._empty_result(text)
        
        print(f"🔍 Analyzing: {text[:80]}...")
        start_time = time.time()
        
        # Truncate to model max length
        text_truncated = text[:512]
        
        # Run classification
        results = self.classifier(text_truncated)
        predictions = results[0] if isinstance(results, list) else results
        
        # Parse predictions
        hate_prediction = None
        all_predictions = []
        
        for pred in predictions:
            label = pred["label"]
            score = pred["score"]
            
            all_predictions.append({
                "label": label,
                "score": round(score, 4)
            })
            
            # Check for hate speech - FIXED LOGIC
            if self._is_hate_label(label) and score >= self.threshold:
                if hate_prediction is None or score > hate_prediction["score"]:
                    hate_prediction = {"label": label, "score": score}
        
        # Build result
        if hate_prediction:
            result = {
                "is_hate_speech": True,
                "confidence": round(hate_prediction["score"], 4),
                "primary_label": hate_prediction["label"],
                "severity": self._calculate_severity(hate_prediction["score"]),
                "categories": self._extract_categories(text),
                "all_predictions": all_predictions,
                "guidance": self._generate_guidance(
                    hate_prediction["score"],
                    self._extract_categories(text)
                ),
                "text_analyzed": text,
                "processing_time": round(time.time() - start_time, 3)
            }
            print(f"⚠️  HATE SPEECH DETECTED: {hate_prediction['label']} ({hate_prediction['score']:.2%})")
        else:
            result = self._empty_result(text)
            result["all_predictions"] = all_predictions
            result["processing_time"] = round(time.time() - start_time, 3)
            print(f"✅ No hate speech detected")
        
        return result
    
    def _is_hate_label(self, label: str) -> bool:
        """
        Check if label indicates hate speech
        FIXED: Now correctly handles "nothate" labels
        """
        label_lower = label.lower().strip()
        
        # Explicit non-hate labels (check these first!)
        non_hate_labels = [
            "nothate", 
            "not_hate", 
            "not hate", 
            "normal", 
            "neutral",
            "not-hate",
            "clean",
            "acceptable"
        ]
        
        # If it's explicitly not hate, return False
        if label_lower in non_hate_labels:
            return False
        
        # Check for hate speech indicators
        hate_keywords = [
            "hate", 
            "offensive", 
            "toxic", 
            "hateful", 
            "attack", 
            "abusive",
            "harassment",
            "threat"
        ]
        
        # Only return True if it contains hate keywords AND is not a "not hate" variant
        for keyword in hate_keywords:
            if keyword in label_lower and "not" not in label_lower:
                return True
        
        return False
    
    def _calculate_severity(self, confidence: float) -> str:
        """Calculate severity level based on confidence"""
        if confidence >= 0.9:
            return "severe"
        elif confidence >= 0.75:
            return "moderate"
        elif confidence >= 0.6:
            return "mild"
        return "low"
    
    def _extract_categories(self, text: str) -> List[str]:
        """
        Extract hate speech categories from text
        Uses keyword matching (can be improved with multi-label classifier)
        """
        categories = []
        text_lower = text.lower()
        
        category_keywords = {
            "racism": [
                "race", "racial", "ethnic", "color", "black", "white", 
                "asian", "latino", "african", "racist", "supremac"
            ],
            "sexism": [
                "gender", "woman", "women", "female", "male", "sexist",
                "feminist", "misogyn"
            ],
            "homophobia": [
                "gay", "lesbian", "lgbt", "homosexual", "queer", 
                "trans", "transgender", "lgbtq"
            ],
            "xenophobia": [
                "immigrant", "foreigner", "refugee", "alien", "border",
                "illegal", "deportation", "nationalism"
            ],
            "religious": [
                "religion", "muslim", "christian", "jewish", "hindu",
                "islam", "jew", "terrorist", "radical", "atheist"
            ],
            "ableism": [
                "disabled", "disability", "handicap", "mental", "retard"
            ],
            "ageism": [
                "old", "young", "boomer", "millennial", "elderly"
            ],
            "violence": [
                "kill", "death", "die", "murder", "attack", "destroy",
                "hurt", "harm", "shoot", "bomb", "assault", "threat"
            ]
        }
        
        # Check each category
        for category, keywords in category_keywords.items():
            if any(keyword in text_lower for keyword in keywords):
                categories.append(category)
        
        return categories if categories else ["general"]
    
    def _generate_guidance(self, confidence: float, categories: List[str]) -> str:
        """Generate guidance message based on detection"""
        severity = self._calculate_severity(confidence)
        
        guidance_templates = {
            "severe": {
                "message": "🚨 SEVERE HATE SPEECH DETECTED",
                "action": "This content contains severe hate speech that could cause serious harm. Immediate action is recommended.",
                "recommendations": [
                    "Report this content to platform moderators immediately",
                    "Document the incident with screenshots and timestamps",
                    "Consider contacting appropriate authorities if threats are present",
                    "Seek support if you're affected by this content",
                    "Do not engage directly with the source"
                ]
            },
            "moderate": {
                "message": "⚠️ MODERATE HATE SPEECH DETECTED",
                "action": "This content contains harmful language that violates community guidelines and can cause emotional harm.",
                "recommendations": [
                    "Address this behavior through education and intervention",
                    "Report to moderators if the behavior persists",
                    "Encourage respectful and inclusive communication",
                    "Provide resources on the impact of hate speech",
                    "Monitor for escalation"
                ]
            },
            "mild": {
                "message": "⚡ POTENTIALLY HARMFUL LANGUAGE DETECTED",
                "action": "This content may contain language that could be offensive or hurtful to some individuals.",
                "recommendations": [
                    "Be mindful of the impact of your words on others",
                    "Consider rephrasing in a more respectful way",
                    "Learn about the effects of hate speech on communities",
                    "Practice inclusive and empathetic communication",
                    "Reflect on unconscious biases"
                ]
            },
            "low": {
                "message": "ℹ️ QUESTIONABLE LANGUAGE DETECTED",
                "action": "This content has been flagged but may be contextual or require human review.",
                "recommendations": [
                    "Review the context of this communication",
                    "Consider if the language could be misinterpreted",
                    "Promote clear and respectful dialogue",
                    "Be aware of how words can affect different audiences"
                ]
            }
        }
        
        template = guidance_templates.get(severity, guidance_templates["low"])
        
        guidance = f"{template['message']}\n\n"
        guidance += f"Confidence: {confidence:.1%}\n"
        guidance += f"Severity: {severity.upper()}\n"
        guidance += f"Categories: {', '.join(categories)}\n\n"
        guidance += f"{template['action']}\n\n"
        guidance += "Recommended Actions:\n"
        for i, rec in enumerate(template['recommendations'], 1):
            guidance += f"{i}. {rec}\n"
        
        return guidance
    
    def _empty_result(self, text: str) -> Dict:
        """Return empty result when no hate speech detected"""
        return {
            "is_hate_speech": False,
            "confidence": 0.0,
            "primary_label": "not_hate",
            "severity": "none",
            "categories": [],
            "all_predictions": [],
            "guidance": "✅ No hate speech detected. Content appears to be acceptable and within community guidelines.",
            "text_analyzed": text,
            "processing_time": 0.0
        }
    
    def batch_detect(self, texts: List[str]) -> List[Dict]:
        """
        Detect hate speech in multiple texts
        
        Args:
            texts: List of texts to analyze
        
        Returns:
            List of detection results
        """
        results = []
        print(f"📊 Analyzing batch of {len(texts)} texts...")
        
        for i, text in enumerate(texts, 1):
            print(f"Processing {i}/{len(texts)}...")
            result = self.detect(text)
            results.append(result)
        
        return results