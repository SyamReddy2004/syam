import pickle
import pandas as pd
import numpy as np
import os
import json
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# Determine base directory
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Ensure directories exist
HISTORY_DIR = os.path.join(BASE_DIR, 'farmer_history')
if not os.path.exists(HISTORY_DIR):
    os.makedirs(HISTORY_DIR)

# Load Models & Knowledge Base
model = None
knowledge = None

def load_resources():
    global model, knowledge
    try:
        model_path = os.path.join(BASE_DIR, 'models', 'crop_recommendation_model.pkl')
        kb_path = os.path.join(BASE_DIR, 'models', 'knowledge_base.pkl')
        
        with open(model_path, 'rb') as f:
            model = pickle.load(f)
            
        if os.path.exists(kb_path):
            with open(kb_path, 'rb') as f:
                knowledge = pickle.load(f)
        else:
            knowledge = {} # Fallback
            
        print("Resources loaded successfully.")
    except Exception as e:
        print(f"Error loading resources: {e}")

load_resources()

def get_smart_advisory(crop, humidity, rainfall):
    # Defaults
    advice = {
        "irrigation": "Standard irrigation.",
        "pest": "Monitor for standard pests.",
        "calendar": "Check local season.",
        "alert": "None"
    }
    
    if knowledge:
        # Irrigation
        if crop in knowledge.get('irrigation_alerts', {}):
            advice["irrigation"] = knowledge['irrigation_alerts'][crop]
        
        # Pest (Logic based on conditions)
        pest_info = knowledge.get('pest_warning', {}).get(crop, knowledge.get('pest_warning', {}).get('default'))
        if isinstance(pest_info, dict):
            if humidity > 70:
                advice["pest"] = pest_info.get("high_humidity", pest_info.get("normal"))
            elif humidity < 40: # Example logic
                 advice["pest"] = pest_info.get("dry", pest_info.get("normal"))
            else:
                 advice["pest"] = pest_info.get("normal")
        else:
            advice["pest"] = pest_info
            
        # Calendar
        if crop in knowledge.get('seasonal_calendar', {}):
            advice["calendar"] = knowledge['seasonal_calendar'][crop]
            
    return advice

@app.route('/predict', methods=['POST'])
def predict():
    if model is None:
        return jsonify({"status": "error", "message": "Model not ready"}), 503
    
    try:
        data = request.json
        features = [
            data['n'], data['p'], data['k'], 
            data['temperature'], data['humidity'], 
            data['ph'], data['rainfall']
        ]
        
        # Predict
        prediction = model.predict([features])[0]
        
        # Generate Smart Advisory
        smart_advice = get_smart_advisory(prediction, data['humidity'], data['rainfall'])
        
        result = {
            "status": "success",
            "prediction": prediction,
            "advisory": {
                "irrigation": smart_advice['irrigation'],
                "fertilizer": "Maintain NP ratio." if data['n'] > 40 else "Add Nitrogen.", # Simplified
                "pest_risk": smart_advice['pest'],
                "calendar": smart_advice['calendar']
            }
        }
        
        # Save Result for Farmer
        save_farmer_result(data, result)
        
        return jsonify(result)
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400

def save_farmer_result(input_data, result_data):
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"advice_{timestamp}.json"
    filepath = os.path.join(HISTORY_DIR, filename)
    
    record = {
        "timestamp": timestamp,
        "input": input_data,
        "result": result_data
    }
    
    with open(filepath, 'w') as f:
        json.dump(record, f, indent=4)

@app.route('/ask', methods=['POST'])
def ask_expert():
    """Simple NL Q&A Interface"""
    try:
        data = request.json
        question = data.get('question', '').lower()
        
        response = "I'm not sure about that. Try asking about 'rice irrigation' or 'maize pests'."
        
        # Simple Keyword Matching (Rule-based NLP)
        if 'irrigation' in question or 'water' in question:
            for crop in ['rice', 'maize', 'cotton', 'coconuts']:
                if crop in question:
                    response = knowledge['irrigation_alerts'].get(crop, f"Standard water needs for {crop}.")
                    break
            else:
                response = "Which crop are you asking about? (e.g. 'water for rice')"
                
        elif 'pest' in question or 'disease' in question or 'bug' in question:
            for crop in ['rice', 'maize']:
                if crop in question:
                    info = knowledge['pest_warning'].get(crop, "General pest control.")
                    if isinstance(info, dict):
                        response = f"Watch out! {info['normal']} If it's humid, check for {info.get('high_humidity', 'fungus')}."
                    else:
                        response = info
                    break
        elif 'season' in question or 'calendar' in question or 'when' in question:
             for crop in ['rice', 'maize', 'wheat']:
                if crop in question:
                    response = knowledge['seasonal_calendar'].get(crop, "Check local season.")
                    break
                    
        return jsonify({"answer": response})

    except Exception as e:
        return jsonify({"answer": "Sorry, I couldn't process that."})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=True)
