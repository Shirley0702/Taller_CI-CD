import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transporter: Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host:
        this.configService.get<string>('SMTP_HOST') ??
        this.configService.get<string>('MAIL_HOST', '127.0.0.1'),
      port: Number(
        this.configService.get<string>('SMTP_PORT') ??
          this.configService.get<number>('MAIL_PORT', 1025),
      ),
      secure: false,
    });
  }

  async enviarCodigo(destinatario: string, codigo: string): Promise<void> {
    await this.transporter.sendMail({
      from: this.configService.get<string>(
        'MAIL_FROM',
        'Biblioteca <no-reply@biblioteca.local>',
      ),
      to: destinatario,
      subject: 'Código de verificación de Biblioteca',
      text: `Tu código de verificación es ${codigo}. Vence en 10 minutos.`,
      html: `<p>Tu código de verificación es <strong>${codigo}</strong>.</p><p>Vence en 10 minutos.</p>`,
    });
  }
}
