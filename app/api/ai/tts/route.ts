import { NextResponse } from "next/server";
import { prepareTextForSpeech } from "@/lib/voice";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        ok: false,
        fallback: true,
        reason: "ELEVENLABS_API_KEY not configured",
      });
    }

    const body = (await request.json()) as {
      text?: string;
      speed?: number;
    };

    const cleanText = prepareTextForSpeech(body.text ?? "");
    if (!cleanText) {
      return NextResponse.json(
        { ok: false, fallback: true, reason: "Empty text" },
        { status: 400 }
      );
    }

    const voiceId =
      process.env.ELEVENLABS_VOICE_ID?.trim() || "EXAVITQu4vr4xnSDxMaL";

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.48,
            similarity_boost: 0.78,
            speed: body.speed ?? 1.0,
          },
        }),
      }
    );

    if (!response.ok) {
      return NextResponse.json({
        ok: false,
        fallback: true,
        reason: `ElevenLabs returned HTTP ${response.status}`,
      });
    }

    const audioBuffer = await response.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({
      ok: false,
      fallback: true,
      reason: "TTS request failed, falling back to browser neural speech.",
    });
  }
}
