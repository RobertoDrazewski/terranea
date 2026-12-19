import nodemailer from 'nodemailer'

const { SMTP_USER, SMTP_PASS, SMTP_HOST = 'smtp.gmail.com', SMTP_PORT = '465', AVISOS_EMAIL } = process.env
const transporte = SMTP_USER && SMTP_PASS
  ? nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: SMTP_PORT === '465', auth: { user: SMTP_USER, pass: SMTP_PASS } })
  : null

export const hayCorreo = () => !!transporte

export async function enviar({ to = AVISOS_EMAIL || SMTP_USER, subject, text, html, attachments }) {
  if (!transporte || !to) return false
  await transporte.sendMail({ from: `Terranea Casa Rural <${SMTP_USER}>`, to, subject, text, html, attachments })
  return true
}
export const avisar = (subject, text) => enviar({ subject, text }).catch((e) => console.warn('Correo:', e.message))
