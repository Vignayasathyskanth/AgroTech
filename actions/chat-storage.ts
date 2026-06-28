"use server";

import { db } from "@/lib/db";
import { chats } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { deleteImageFromBlob } from "@/lib/blob-storage";
import { dbFallback } from "@/lib/db-fallback";

export interface ChatMessageData {
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  thinkingText?: string;
  audioBase64?: string;
  imageUrl?: string;
}

// Save a single message to database
export async function saveMessage(message: ChatMessageData) {
  try {
    if (!dbFallback.isDbAvailable()) {
      const saved = await dbFallback.insertChat(message);
      return { success: true, message: saved };
    }

    await db.insert(chats).values({
      sessionId: message.sessionId,
      role: message.role,
      content: message.content,
      thinkingText: message.thinkingText,
      audioBase64: message.audioBase64,
      imageUrl: message.imageUrl,
    });
    return { success: true };
  } catch (error) {
    console.error("Error saving message in DB, falling back to local storage:", error);
    try {
      const saved = await dbFallback.insertChat(message);
      return { success: true, message: saved };
    } catch (fallbackError) {
      return { success: false, error: String(fallbackError) };
    }
  }
}

// Load messages for a session from database
export async function loadSessionMessages(sessionId: string) {
  try {
    if (!dbFallback.isDbAvailable()) {
      const messages = await dbFallback.getChats(sessionId);
      return { success: true, messages };
    }

    const messages = await db
      .select()
      .from(chats)
      .where(eq(chats.sessionId, sessionId))
      .orderBy(chats.timestamp);
    
    return { success: true, messages };
  } catch (error) {
    console.error("Error loading messages from DB, falling back to local storage:", error);
    try {
      const messages = await dbFallback.getChats(sessionId);
      return { success: true, messages };
    } catch (fallbackError) {
      return { success: false, error: String(fallbackError), messages: [] };
    }
  }
}

// Delete all messages for a session
export async function clearSessionMessages(sessionId: string) {
  try {
    if (!dbFallback.isDbAvailable()) {
      await dbFallback.clearChats(sessionId);
      return { success: true };
    }

    // Get all messages to delete their blob images
    const messages = await db
      .select()
      .from(chats)
      .where(eq(chats.sessionId, sessionId));
    
    // Delete blob images (only if they're blob URLs, not base64)
    await Promise.all(
      messages.map((msg) => {
        if (msg.imageUrl && msg.imageUrl.startsWith("https://") && msg.imageUrl.includes("blob.vercel-storage.com")) {
          return deleteImageFromBlob(msg.imageUrl);
        }
        return Promise.resolve({ success: true });
      })
    );
    
    await db.delete(chats).where(eq(chats.sessionId, sessionId));
    return { success: true };
  } catch (error) {
    console.error("Error clearing messages from DB, falling back to local storage:", error);
    try {
      await dbFallback.clearChats(sessionId);
      return { success: true };
    } catch (fallbackError) {
      return { success: false, error: String(fallbackError) };
    }
  }
}
