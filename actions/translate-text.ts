"use server";

/**
 * Translates English text to a target Indian language using a free, keyless Google Translate endpoint.
 * Falls back to the original text if the translation fails.
 */
export async function translateText(
  text: string,
  targetLanguage: string
): Promise<string> {
  try {
    // If target is English, return as-is
    if (targetLanguage === "en-IN" || targetLanguage === "en") {
      return text;
    }

    // Map language codes to Google Translate codes
    const langMap: Record<string, string> = {
      "hi-IN": "hi",
      "bn-IN": "bn",
      "gu-IN": "gu",
      "kn-IN": "kn",
      "ml-IN": "ml",
      "mr-IN": "mr",
      "od-IN": "or", // Odia
      "pa-IN": "pa",
      "ta-IN": "ta",
      "te-IN": "te",
    };

    const targetLang = langMap[targetLanguage] || targetLanguage.split("-")[0];

    // Call free unauthenticated Google Translate API
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
      },
      next: { revalidate: 3600 } // Cache translation for 1 hour
    });

    if (!response.ok) {
      console.error("Free Translate API failed with status:", response.status);
      return text;
    }

    const data = await response.json();
    if (data && data[0]) {
      // Google Translate returns array of chunks, map and join them
      const translated = data[0]
        .map((chunk: any) => chunk[0])
        .filter(Boolean)
        .join("");
      return translated || text;
    }

    return text;
  } catch (error) {
    console.error("Translation helper error:", error);
    return text; // Fallback to original text
  }
}
