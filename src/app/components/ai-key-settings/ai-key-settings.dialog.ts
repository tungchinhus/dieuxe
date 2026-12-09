import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AiKeySettingsService } from '../../services/ai-key-settings.service';

@Component({
  selector: 'app-ai-key-settings-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  template: `
  <h2 mat-dialog-title>Khóa API Gemini</h2>
  <div mat-dialog-content>
    <p class="note">
      Dùng cho trợ lý AI. Khóa chỉ lưu trên trình duyệt này, gắn với tài khoản của bạn;
      không gửi lên máy chủ của hệ thống. Lấy khóa miễn phí tại
      <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.
    </p>

    @if (daLuu) {
      <div class="saved"><mat-icon>check_circle</mat-icon> Đã lưu: <code>{{ khoaDaChe }}</code></div>
    } @else if (macDinh) {
      <div class="saved"><mat-icon>verified_user</mat-icon> Đang dùng khóa mặc định của admin. Nhập khóa riêng bên dưới nếu muốn thay.</div>
    } @else {
      <div class="saved none"><mat-icon>info</mat-icon> Chưa có khóa trên trình duyệt này.</div>
    }

    <mat-form-field appearance="outline" class="full-width">
      <mat-label>{{ daLuu ? 'Nhập khóa mới để thay' : 'Dán khóa API' }}</mat-label>
      <input matInput [type]="an ? 'password' : 'text'" [(ngModel)]="khoa"
             autocomplete="off" spellcheck="false" (keyup.enter)="luu()" />
      <button mat-icon-button matSuffix type="button" (click)="an = !an" [attr.aria-label]="an ? 'Hiện khóa' : 'Ẩn khóa'">
        <mat-icon>{{ an ? 'visibility_off' : 'visibility' }}</mat-icon>
      </button>
    </mat-form-field>
  </div>
  <div mat-dialog-actions align="end">
    @if (daLuu) {
      <button mat-button color="warn" (click)="xoa()">Xóa khóa</button>
    }
    <button mat-stroked-button (click)="dong()">Đóng</button>
    <button mat-raised-button color="primary" (click)="luu()" [disabled]="!khoa.trim()">Lưu</button>
  </div>
  `,
  styles: [`
    .full-width { width: 100%; }
    .note { margin: 0 0 12px; font-size: 13px; color: #555; line-height: 1.5; }
    .saved { display: flex; align-items: center; gap: 6px; margin-bottom: 12px; color: #2e7d32; font-size: 13px; }
    .saved.none { color: #757575; }
    .saved mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `],
})
export class AiKeySettingsDialog {
  private keys = inject(AiKeySettingsService);
  private ref = inject(MatDialogRef<AiKeySettingsDialog>);
  private snack = inject(MatSnackBar);

  khoa = '';
  an = true;
  daLuu = this.keys.nguon() === 'ca-nhan';
  macDinh = this.keys.nguon() === 'mac-dinh';
  khoaDaChe = this.daLuu ? AiKeySettingsService.mask(this.keys.getKey()) : '';

  luu(): void {
    if (!this.keys.setKey(this.khoa)) return;
    this.thongBao('Đã lưu khóa API Gemini trên trình duyệt này');
    this.ref.close(true);
  }

  xoa(): void {
    this.keys.clearKey();
    this.thongBao('Đã xóa khóa API Gemini');
    this.ref.close(false);
  }

  dong(): void {
    this.ref.close();
  }

  private thongBao(text: string): void {
    this.snack.open(text, 'Đóng', { duration: 3000, horizontalPosition: 'right', verticalPosition: 'top' });
  }
}
