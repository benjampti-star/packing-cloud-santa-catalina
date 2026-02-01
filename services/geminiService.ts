
import { GoogleGenAI } from "@google/genai";

export async function editImageWithGemini(
  base64Image: string,
  prompt: string,
  mimeType: string = 'image/png'
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Image.split(',')[1] || base64Image,
              mimeType: mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
    });

    if (!response.candidates?.[0]?.content?.parts) {
      throw new Error("No response parts received from Gemini.");
    }

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:${mimeType};base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("No edited image returned by the model.");
  } catch (error) {
    console.error("Error editing image with Gemini:", error);
    throw error;
  }
}
