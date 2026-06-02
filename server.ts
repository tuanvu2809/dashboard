import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "dummy" });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // API Route for AI Analyst
  app.post("/api/analyze", async (req, res) => {
    try {
      const { reportType, dataContext } = req.body;
      
      const prompt = `
Bạn là Senior Sales Analyst ngành FMCG. Phân tích thật NGẮN GỌN, SÚC TÍCH, đi thẳng vào vấn đề. 
Dưới đây là một phần dữ liệu tổng hợp cho báo cáo: ${reportType}.
Dữ liệu:
${JSON.stringify(dataContext)}

Yêu cầu phân tích (Trình bày cực kỳ ngắn gọn, dùng gạch đầu dòng tóm tắt ý chính, tối đa 1-2 câu cho mỗi mục, tuyệt đối không viết dài dòng giải thích dông dài):
1. Tóm tắt performance tổng quan & So sánh actual với target (chỉ nói con số).
2. Key account/platform/SKU/brand đang kéo số hoặc làm sụt số giảm (nêu đích danh).
3. Chỉ ra các điểm giảm bất thường hoặc Insight về Cohort/Retention (nếu có).
4. 1-2 Action đề xuất tức thời.

Format đầu ra:
- 📌 Tổng quan
- 📈 Đóng góp chính
- ⚠️ Vấn đề & Insight
- ⚡ Hành động đề xuất
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: prompt,
      });

      res.json({ result: response.text });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Failed to analyze" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
