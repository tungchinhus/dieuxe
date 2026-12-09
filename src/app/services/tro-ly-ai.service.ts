import { Injectable, inject } from '@angular/core';
import { AiKeySettingsService } from './ai-key-settings.service';
import {
  MODEL_TRO_LY,
  PhanTichAi,
  SYSTEM_PROMPT_TRO_LY,
  docPhanTichAi,
  taoPromptNguoiDung,
} from './phu-troi-chatbot-ai';
import { QuyLuatHienHanh } from './phu-troi-chatbot';

/**
 * Gọi Gemini bằng khóa người dùng tự nhập (menu tài khoản → "Khóa API Gemini").
 * Chỉ gửi đúng ý người dùng vừa gõ và danh sách quy luật hiện hành; không gửi dữ liệu nhân viên.
 */
@Injectable({ providedIn: 'root' })
export class TroLyAiService {
  private keys = inject(AiKeySettingsService);

  async phanTich(text: string, quyLuat: QuyLuatHienHanh[]): Promise<PhanTichAi> {
    const apiKey = this.keys.getKey();
    if (!apiKey) throw new Error('Chưa có khóa API Gemini');

    // Nạp thư viện khi cần để không làm nặng lúc mở trang.
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
      model: MODEL_TRO_LY,
      systemInstruction: SYSTEM_PROMPT_TRO_LY,
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 4096 },
    });
    const result = await model.generateContent(taoPromptNguoiDung(text, quyLuat));
    const ketQua = docPhanTichAi(result.response.text());
    if (!ketQua) throw new Error('Gemini trả về kết quả không đọc được');
    return ketQua;
  }
}
