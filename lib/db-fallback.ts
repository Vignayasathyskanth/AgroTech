import fs from "fs";
import path from "path";

// Memory cache as the absolute fallback
let memoryChats: any[] = [];
let memoryPlantHistory: any[] = [];

// Determine paths for file-based fallback (stored in .next directory inside the workspace)
const CHATS_FILE = path.join(process.cwd(), ".next", "chats-fallback.json");
const PLANT_HISTORY_FILE = path.join(process.cwd(), ".next", "plant-history-fallback.json");

function ensureDir(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadFromFile(filePath: string, defaultVal: any[]): any[] {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(data);
    }
  } catch (e) {
    console.warn("Failed to load database fallback file:", filePath, e);
  }
  return defaultVal;
}

function saveToFile(filePath: string, data: any[]) {
  try {
    ensureDir(filePath);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
  } catch (e) {
    console.warn("Failed to save database fallback file:", filePath, e);
  }
}

// Fallback repository
export const dbFallback = {
  isDbAvailable() {
    return !!process.env.DATABASE_URL || !!process.env.POSTGRES_URL;
  },

  async getChats(sessionId: string) {
    const list = loadFromFile(CHATS_FILE, memoryChats);
    memoryChats = list; // Sync in memory
    return list
      .filter((c: any) => c.sessionId === sessionId)
      .map((c) => ({
        ...c,
        timestamp: new Date(c.timestamp),
      }));
  },

  async insertChat(chat: any) {
    const list = loadFromFile(CHATS_FILE, memoryChats);
    const newChat = {
      id: chat.id || "chat_" + Math.random().toString(36).substring(2, 11),
      sessionId: chat.sessionId,
      role: chat.role,
      content: chat.content,
      thinkingText: chat.thinkingText || null,
      audioBase64: chat.audioBase64 || null,
      imageUrl: chat.imageUrl || null,
      timestamp: new Date().toISOString(),
    };
    list.push(newChat);
    memoryChats = list;
    saveToFile(CHATS_FILE, list);
    return newChat;
  },

  async clearChats(sessionId: string) {
    let list = loadFromFile(CHATS_FILE, memoryChats);
    list = list.filter((c: any) => c.sessionId !== sessionId);
    memoryChats = list;
    saveToFile(CHATS_FILE, list);
  },

  async getPlantHistory(sessionId: string) {
    const list = loadFromFile(PLANT_HISTORY_FILE, memoryPlantHistory);
    memoryPlantHistory = list;
    return list
      .filter((p: any) => p.sessionId === sessionId)
      .map((p) => ({
        ...p,
        timestamp: new Date(p.timestamp),
      }));
  },

  async insertPlantHistory(item: any) {
    const list = loadFromFile(PLANT_HISTORY_FILE, memoryPlantHistory);
    const newItem = {
      id: item.id || "scan_" + Math.random().toString(36).substring(2, 11),
      sessionId: item.sessionId,
      imageUrl: item.imageUrl,
      plantName: item.plantName || null,
      plantDescription: item.plantDescription || null,
      plantProbability: item.plantProbability || null,
      disease: item.disease,
      probability: item.probability,
      symptoms: item.symptoms || null,
      treatment: item.treatment || null,
      prevention: item.prevention || null,
      isHealthy: item.isHealthy ? "true" : "false",
      timestamp: new Date().toISOString(),
    };
    list.push(newItem);
    memoryPlantHistory = list;
    saveToFile(PLANT_HISTORY_FILE, list);
    return newItem;
  },

  async deletePlantHistory(sessionId: string) {
    let list = loadFromFile(PLANT_HISTORY_FILE, memoryPlantHistory);
    list = list.filter((p: any) => p.sessionId !== sessionId);
    memoryPlantHistory = list;
    saveToFile(PLANT_HISTORY_FILE, list);
  },

  async deleteSinglePlantHistory(id: string) {
    let list = loadFromFile(PLANT_HISTORY_FILE, memoryPlantHistory);
    list = list.filter((p: any) => p.id !== id);
    memoryPlantHistory = list;
    saveToFile(PLANT_HISTORY_FILE, list);
  },
};
