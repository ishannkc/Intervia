'use server'

import {GoogleGenAI} from '@google/genai'

const ai = new GoogleGenAI()

export async function generateAnswer(prompt:string){
    try{
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents:prompt
        })

        return response.text ?? 'No response'
    }catch(e){
        console.error(e)
    }
}