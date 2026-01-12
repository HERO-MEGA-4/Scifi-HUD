import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeScene = async (base64Image: string): Promise<string> => {
  try {
    // Strip the prefix if present (e.g., "data:image/jpeg;base64,")
    const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Data
            }
          },
          {
            text: `System Command: Analyze visual input.
            
            Persona: Futuristic Military AI (HUD Interface).
            Output Format: Tactical bullet points.
            Max Length: 50 words.
            
            Identify:
            1. Potential Threats or HOSTILES.
            2. Key Objects of Interest.
            3. Environmental Hazards.
            
            Tone: Robotic, precise, urgent.`
          }
        ]
      }
    });

    return response.text || "SYSTEM ERROR: UNABLE TO PROCESS VISUAL DATA.";
  } catch (error) {
    console.error("Gemini Analysis Failed:", error);
    return "CONNECTION LOST. UNABLE TO REACH MAINFRAME.";
  }
};