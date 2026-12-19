// Textos de los correos al huésped, en el idioma de su reserva
const T = {
  es: { pagoAsunto: 'Terranea Casa Rural: pague la seña de su reserva', pagoCuerpo: (n, f, url) => `Estimado/a ${n}:\n\nRecibimos su reserva del ${f}. Para dejarla confirmada, pague la seña en este enlace:\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  en: { pagoAsunto: 'Terranea Casa Rural: pay the deposit for your booking', pagoCuerpo: (n, f, url) => `Dear ${n},\n\nWe received your booking for ${f}. To confirm it, please pay the deposit here:\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  pt: { pagoAsunto: 'Terranea Casa Rural: pague o sinal da sua reserva', pagoCuerpo: (n, f, url) => `Prezado(a) ${n},\n\nRecebemos a sua reserva de ${f}. Para confirmá-la, pague o sinal neste link:\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  fr: { pagoAsunto: 'Terranea Casa Rural : réglez l’acompte de votre réservation', pagoCuerpo: (n, f, url) => `Bonjour ${n},\n\nNous avons bien reçu votre réservation du ${f}. Pour la confirmer, réglez l’acompte via ce lien :\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  it: { pagoAsunto: 'Terranea Casa Rural: versi la caparra della prenotazione', pagoCuerpo: (n, f, url) => `Gentile ${n},\n\nAbbiamo ricevuto la sua prenotazione del ${f}. Per confermarla, versi la caparra a questo link:\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  de: { pagoAsunto: 'Terranea Casa Rural: Bitte zahlen Sie die Anzahlung', pagoCuerpo: (n, f, url) => `Guten Tag ${n},\n\nwir haben Ihre Buchung vom ${f} erhalten. Zur Bestätigung zahlen Sie bitte die Anzahlung über diesen Link:\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  nl: { pagoAsunto: 'Terranea Casa Rural: betaal de aanbetaling voor uw boeking', pagoCuerpo: (n, f, url) => `Geachte ${n},\n\nWij hebben uw boeking van ${f} ontvangen. Betaal de aanbetaling via deze link om te bevestigen:\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  pl: { pagoAsunto: 'Terranea Casa Rural: prosimy o wpłatę zaliczki', pagoCuerpo: (n, f, url) => `Szanowni Państwo ${n},\n\notrzymaliśmy rezerwację na ${f}. Aby ją potwierdzić, prosimy wpłacić zaliczkę pod tym linkiem:\n${url}\n\nTerranea Casa Rural, Maipú, Mendoza.` },
  zh: { pagoAsunto: 'Terranea Casa Rural：请支付预订定金', pagoCuerpo: (n, f, url) => `${n} 您好：\n\n我们已收到您 ${f} 的预订。请通过以下链接支付定金以确认预订：\n${url}\n\nTerranea Casa Rural，门多萨，迈普。` },
  ja: { pagoAsunto: 'Terranea Casa Rural：ご予約の手付金のお支払い', pagoCuerpo: (n, f, url) => `${n} 様\n\n${f} のご予約を承りました。予約確定のため、次のリンクから手付金をお支払いください。\n${url}\n\nTerranea Casa Rural（メンドーサ、マイプー）` },
  ko: { pagoAsunto: 'Terranea Casa Rural: 예약 보증금을 결제해 주세요', pagoCuerpo: (n, f, url) => `${n} 님,\n\n${f} 예약이 접수되었습니다. 예약 확정을 위해 아래 링크에서 보증금을 결제해 주세요.\n${url}\n\nTerranea Casa Rural, 멘도사 마이푸.` },
  ru: { pagoAsunto: 'Terranea Casa Rural: оплатите залог за бронирование', pagoCuerpo: (n, f, url) => `Уважаемый(ая) ${n},\n\nмы получили ваше бронирование на ${f}. Чтобы подтвердить его, оплатите залог по ссылке:\n${url}\n\nTerranea Casa Rural, Майпу, Мендоса.` },
}
export const textos = (idioma) => T[String(idioma || '').slice(0, 2)] || T.es

// Confirmación de reserva: [asunto, saludo, reserva, horarios, rótulo de dirección, adjunto, cierre]
const CONF = {
 "es": [
  "Terranea Casa Rural: su reserva está confirmada",
  "Estimado/a {n}:",
  "Su reserva del {f} está confirmada.",
  "Llegada desde las {ci}, salida hasta las {co}.",
  "Dirección",
  "Adjuntamos el comprobante de su reserva.",
  "Lo esperamos."
 ],
 "en": [
  "Terranea Casa Rural: your booking is confirmed",
  "Dear {n},",
  "Your booking for {f} is confirmed.",
  "Check-in from {ci}, check-out until {co}.",
  "Address",
  "Your booking confirmation is attached.",
  "We look forward to welcoming you."
 ],
 "pt": [
  "Terranea Casa Rural: a sua reserva está confirmada",
  "Prezado(a) {n},",
  "A sua reserva de {f} está confirmada.",
  "Chegada a partir das {ci}, saída até às {co}.",
  "Endereço",
  "Anexamos o comprovante da sua reserva.",
  "Aguardamos a sua visita."
 ],
 "fr": [
  "Terranea Casa Rural : votre réservation est confirmée",
  "Bonjour {n},",
  "Votre réservation du {f} est confirmée.",
  "Arrivée à partir de {ci}, départ avant {co}.",
  "Adresse",
  "Vous trouverez ci-joint la confirmation de votre réservation.",
  "Nous nous réjouissons de vous accueillir."
 ],
 "it": [
  "Terranea Casa Rural: la sua prenotazione è confermata",
  "Gentile {n},",
  "La sua prenotazione del {f} è confermata.",
  "Arrivo dalle {ci}, partenza entro le {co}.",
  "Indirizzo",
  "In allegato la conferma della prenotazione.",
  "Vi aspettiamo."
 ],
 "de": [
  "Terranea Casa Rural: Ihre Buchung ist bestätigt",
  "Guten Tag {n},",
  "Ihre Buchung vom {f} ist bestätigt.",
  "Anreise ab {ci} Uhr, Abreise bis {co} Uhr.",
  "Adresse",
  "Die Buchungsbestätigung finden Sie im Anhang.",
  "Wir freuen uns auf Sie."
 ],
 "nl": [
  "Terranea Casa Rural: uw boeking is bevestigd",
  "Geachte {n},",
  "Uw boeking van {f} is bevestigd.",
  "Aankomst vanaf {ci}, vertrek tot {co}.",
  "Adres",
  "In de bijlage vindt u de bevestiging van uw boeking.",
  "Wij verwelkomen u graag."
 ],
 "pl": [
  "Terranea Casa Rural: rezerwacja potwierdzona",
  "Szanowni Państwo {n},",
  "Rezerwacja na {f} została potwierdzona.",
  "Przyjazd od {ci}, wyjazd do {co}.",
  "Adres",
  "W załączniku potwierdzenie rezerwacji.",
  "Czekamy na Państwa."
 ],
 "zh": [
  "Terranea Casa Rural：您的预订已确认",
  "{n} 您好：",
  "您 {f} 的预订已确认。",
  "入住时间 {ci} 起，退房时间 {co} 前。",
  "地址",
  "附件为您的预订确认单。",
  "期待您的光临。"
 ],
 "ja": [
  "Terranea Casa Rural：ご予約が確定しました",
  "{n} 様",
  "{f} のご予約が確定しました。",
  "チェックインは {ci} から、チェックアウトは {co} までです。",
  "住所",
  "ご予約確認書を添付します。",
  "お越しをお待ちしております。"
 ],
 "ko": [
  "Terranea Casa Rural: 예약이 확정되었습니다",
  "{n} 님,",
  "{f} 예약이 확정되었습니다.",
  "체크인 {ci}부터, 체크아웃 {co}까지입니다.",
  "주소",
  "예약 확인서를 첨부합니다.",
  "방문을 기다리겠습니다."
 ],
 "ru": [
  "Terranea Casa Rural: бронирование подтверждено",
  "Уважаемый(ая) {n},",
  "Ваше бронирование на {f} подтверждено.",
  "Заезд с {ci}, выезд до {co}.",
  "Адрес",
  "Подтверждение бронирования прилагается.",
  "Ждём вас."
 ]
}
export const MAPA = 'https://www.google.com/maps/search/?api=1&query=-33.0178017,-68.7336303'
export const DIRECCION = 'Espejo 5683, Russell, Maipú, Mendoza'

export function confirmacion(idioma, { nombre, entrada, salida, checkin, checkout, conPdf }) {
  const [asunto, saludo, reserva, horarios, dir, adjunto, cierre] = CONF[String(idioma || '').slice(0, 2)] || CONF.es
  const f = `${entrada.split('-').reverse().join('/')} - ${salida.split('-').reverse().join('/')}`
  const r = (s) => s.replace('{n}', nombre).replace('{f}', f).replace('{ci}', checkin).replace('{co}', checkout)
  const lineas = [r(saludo), '', r(reserva), r(horarios), ...(conPdf ? [adjunto] : []), '', cierre, 'Terranea Casa Rural']
  const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  const html = [esc(r(saludo)), '', esc(r(reserva)), esc(r(horarios)), `${esc(dir)}: <a href="${MAPA.replaceAll('&', '&amp;')}">${DIRECCION}</a>`, ...(conPdf ? [esc(adjunto)] : []), '', esc(cierre), 'Terranea Casa Rural']
    .map((l) => (l ? `<p style="margin:0 0 .6em">${l}</p>` : '')).join('')
  return { asunto, text: [...lineas.slice(0, 4), `${dir}: ${DIRECCION} ${MAPA}`, ...lineas.slice(4)].join('\n'), html }
}
