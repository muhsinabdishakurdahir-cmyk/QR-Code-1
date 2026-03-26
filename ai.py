import sys
import json
import sqlite3

class FCS_AI_Assistant:
    def __init__(self, db_path="fcsqr_db.sqlite"):
        self.db_path = db_path
        # In a real scenario, this would connect to the main SQL DB
        # self.conn = sqlite3.connect(self.db_path)
        
    def get_response(self, user_msg):
        msg = user_msg.lower()
        
        # Action Triggers
        if "dark" in msg or "madooba" in msg:
            return {
                "response": "Hubaal! Waxaan kuu beddelayaa **Onyx Dark Mode** si aad ugu raaxaysato aragtida.",
                "action": "SET_THEME:Dark"
            }
        
        if "save" in msg or "keydi" in msg:
            return {
                "response": "Mashruucaaga waa mid muhiim ah, hadda ayaan kuu keydinayaa database-ka.",
                "action": "SAVE_PROJECT"
            }
            
        # General Knowledge (Somali)
        if "lacag" in msg or "payment" in msg:
            return {
                "response": "Waxaan taageernaa MasterCard iyo SAAD. Qiimahayagu waa $5 (Standard), $20 (Pro), iyo **$40 (VIP monthly)**.",
                "action": None
            }
            
        if "python" in msg or "ai" in msg:
            return {
                "response": "Nidaamkayaga AI waxaa lagu dhisay **Python** si uu si degdeg ah ugu jawaabo su'aalahaaga.",
                "action": "SHOW_AI_INFO"
            }

        return {
            "response": "Waa ku salaaman yahay! Waxaan ahay Kaaliyaha FCSQR ee ku shaqeeya AI. Ma kugu caawiyaa dhisidda QR Code-kaaga?",
            "action": None
        }

if __name__ == "__main__":
    if len(sys.argv) > 1:
        user_input = sys.argv[1]
        assistant = FCS_AI_Assistant()
        result = assistant.get_response(user_input)
        print(json.dumps(result))
    else:
        print(json.dumps({"error": "No input provided"}))
