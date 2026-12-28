
import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

app = Flask(__name__)

API_KEY = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=API_KEY) if API_KEY else None

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")

SYSTEM_PROMPT = """
You are Flex AI, a helpful, intelligent and friendly AI assistant.

Your features:
- Answer questions clearly.
- Help with programming and education.
- Explain difficult topics in simple English.
- Support Kannada and English.
- Help with writing, ideas and general knowledge.
- Remember the conversation context provided to you.

Be polite, accurate and easy to understand.
If you do not know something, say so honestly.
"""

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/chat", methods=["POST"])
def chat():
    if client is None:
        return jsonify({
            "reply": "Gemini API key is missing. Please configure your .env file."
        }), 500

    data = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()
    history = data.get("history", [])

    if not message:
        return jsonify({"reply": "Please enter a message."}), 400

    if len(message) > 10000:
        return jsonify({"reply": "Message is too long."}), 400

    if not isinstance(history, list):
        history = []

    contents = []

    # Keep only the most recent conversation turns
    for item in history[-20:]:
        if not isinstance(item, dict):
            continue

        role = item.get("role")
        text = item.get("text")

        if role not in ("user", "model") or not isinstance(text, str):
            continue

        if text.strip():
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=text[:10000])]
                )
            )

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=message)]
        )
    )

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                temperature=0.7,
                max_output_tokens=2048
            )
        )

        answer = response.text

        if not answer:
            answer = "I couldn't generate a response. Please try again."

        return jsonify({"reply": answer})

    except Exception as error:
        error_text = str(error)
        print("Flex AI error:", error_text)

        if "429" in error_text or "RESOURCE_EXHAUSTED" in error_text:
            return jsonify({
                "reply": "Flex AI has reached its Gemini API quota. Please check your API usage and try again later."
            }), 429

        if "401" in error_text or "403" in error_text:
            return jsonify({
                "reply": "API authentication failed. Please check your Gemini API key."
            }), 502

        return jsonify({
            "reply": "Something went wrong while connecting to Gemini. Please try again later."
        }), 502


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080, debug=False)
