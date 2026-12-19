// Feriados y fechas especiales de Argentina para los banners. Los saludos van en los 12 idiomas de la web.
export const IDIOMAS = ['es', 'en', 'pt', 'fr', 'it', 'de', 'nl', 'pl', 'zh', 'ja', 'ko', 'ru']

const pascua = (y) => {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(Date.UTC(y, mes - 1, dia))
}
const fijo = (m, d) => (y) => new Date(Date.UTC(y, m - 1, d))
const desdePascua = (n) => (y) => new Date(pascua(y).getTime() + n * 86_400_000)
// n-ésimo día de la semana (0 = domingo) de un mes
const enesimo = (m, dow, n) => (y) => { const p = new Date(Date.UTC(y, m - 1, 1)); return new Date(Date.UTC(y, m - 1, 1 + ((dow - p.getUTCDay() + 7) % 7) + 7 * (n - 1))) }

// id, nombre corto, fecha, decoración sin costo, pedido para la IA, saludos (es en pt fr it de nl pl zh ja ko ru)
const LISTA = [
  ['anio_nuevo', 'Año Nuevo', fijo(1, 1), 'confeti', 'golden fireworks in the evening sky and a few festive lights', ['Feliz Año Nuevo', 'Happy New Year', 'Feliz Ano Novo', 'Bonne année', 'Buon anno', 'Frohes neues Jahr', 'Gelukkig nieuwjaar', 'Szczęśliwego Nowego Roku', '新年快乐', 'あけましておめでとうございます', '새해 복 많이 받으세요', 'С Новым годом']],
  ['reyes', 'Día de Reyes', fijo(1, 6), 'luces', 'a few warm festive lights and a small golden star in the sky', ['Feliz Día de Reyes', 'Happy Epiphany', 'Feliz Dia de Reis', 'Bonne Épiphanie', 'Buona Epifania', 'Frohes Dreikönigsfest', 'Gezegend Driekoningen', 'Szczęśliwych Trzech Króli', '三王节快乐', '公現祭おめでとう', '주현절을 축하합니다', 'С Днём Трёх Королей']],
  ['san_valentin', 'San Valentín', fijo(2, 14), 'corazones', 'a few soft red hearts and rose petals floating gently', ['Feliz San Valentín', "Happy Valentine's Day", 'Feliz Dia dos Namorados', 'Joyeuse Saint-Valentin', 'Buon San Valentino', 'Alles Gute zum Valentinstag', 'Fijne Valentijnsdag', 'Szczęśliwych Walentynek', '情人节快乐', 'ハッピーバレンタイン', '발렌타인데이 잘 보내세요', 'С Днём святого Валентина']],
  ['carnaval', 'Carnaval', desdePascua(-48), 'confeti', 'colorful confetti and paper streamers in the air', ['Feliz Carnaval', 'Happy Carnival', 'Feliz Carnaval', 'Joyeux Carnaval', 'Buon Carnevale', 'Fröhlichen Karneval', 'Fijn carnaval', 'Wesołego karnawału', '狂欢节快乐', 'カーニバルを楽しもう', '카니발을 즐기세요', 'Весёлого карнавала']],
  ['vendimia', 'Fiesta de la Vendimia', enesimo(3, 6, 1), 'uvas', 'ripe grape clusters on the vines and warm golden harvest light', ['Feliz Vendimia', 'Happy Harvest Season', 'Boa Vindima', 'Bonnes vendanges', 'Buona vendemmia', 'Frohe Weinlese', 'Fijne druivenoogst', 'Udanych winobrań', '葡萄丰收季', 'ブドウの収穫祭を楽しもう', '포도 수확을 축하합니다', 'С праздником сбора винограда']],
  ['memoria', 'Día de la Memoria', fijo(3, 24), 'sobrio', 'a calm, soft and solemn atmosphere with gentle light', ['Día de la Memoria', 'Day of Remembrance', 'Dia da Memória', 'Jour du Souvenir', 'Giorno della Memoria', 'Gedenktag', 'Dag van de Herinnering', 'Dzień Pamięci', '纪念日', '追悼の日', '추모의 날', 'День памяти']],
  ['malvinas', 'Día de Malvinas', fijo(4, 2), 'sobrio', 'a calm, soft and solemn atmosphere with gentle light', ['Día de Malvinas', 'Malvinas Day', 'Dia das Malvinas', 'Journée des Malouines', 'Giorno delle Malvine', 'Malwinen-Gedenktag', 'Malvinas-dag', 'Dzień Malwinów', '马尔维纳斯日', 'マルビナス記念日', '말비나스의 날', 'День Мальвинских островов']],
  ['jueves_santo', 'Jueves Santo', desdePascua(-3), 'sobrio', 'a peaceful spring atmosphere with soft light', ['Jueves Santo', 'Holy Thursday', 'Quinta-feira Santa', 'Jeudi saint', 'Giovedì Santo', 'Gründonnerstag', 'Witte Donderdag', 'Wielki Czwartek', '圣周四', '聖木曜日', '성목요일', 'Великий четверг']],
  ['viernes_santo', 'Viernes Santo', desdePascua(-2), 'sobrio', 'a peaceful spring atmosphere with soft light', ['Viernes Santo', 'Good Friday', 'Sexta-feira Santa', 'Vendredi saint', 'Venerdì Santo', 'Karfreitag', 'Goede Vrijdag', 'Wielki Piątek', '耶稣受难日', '聖金曜日', '성금요일', 'Страстная пятница']],
  ['pascua', 'Pascua', desdePascua(0), 'huevos', 'a few pastel decorated Easter eggs in the grass and spring flowers', ['Feliz Pascua', 'Happy Easter', 'Feliz Páscoa', 'Joyeuses Pâques', 'Buona Pasqua', 'Frohe Ostern', 'Fijne Pasen', 'Wesołych Świąt Wielkanocnych', '复活节快乐', 'イースターおめでとう', '부활절을 축하합니다', 'С Пасхой']],
  ['trabajo', 'Día del Trabajador', fijo(5, 1), 'sobrio', 'warm friendly light as in a quiet day of rest', ['Feliz Día del Trabajador', 'Happy Labour Day', 'Feliz Dia do Trabalhador', 'Bonne fête du Travail', 'Buona Festa dei Lavoratori', 'Schönen Tag der Arbeit', 'Fijne Dag van de Arbeid', 'Szczęśliwego Święta Pracy', '劳动节快乐', 'メーデー', '노동절을 축하합니다', 'С Днём труда']],
  ['mayo', '25 de Mayo', fijo(5, 25), 'patrio', 'a sky-blue and white ribbon bunting and a small Argentine flag', ['Feliz 25 de Mayo', 'Happy May Revolution Day', 'Feliz Dia da Revolução de Maio', 'Bonne fête de la Révolution de Mai', 'Buona Festa della Rivoluzione di Maggio', 'Tag der Mairevolution', 'Dag van de Meirevolutie', 'Dzień Rewolucji Majowej', '五月革命日快乐', '五月革命記念日', '5월 혁명 기념일', 'С Днём Майской революции']],
  ['padre', 'Día del Padre', enesimo(6, 0, 3), 'sobrio', 'a warm family-friendly atmosphere with golden light', ['Feliz Día del Padre', "Happy Father's Day", 'Feliz Dia dos Pais', 'Bonne fête des pères', 'Buona festa del papà', 'Alles Gute zum Vatertag', 'Fijne Vaderdag', 'Szczęśliwego Dnia Ojca', '父亲节快乐', '父の日おめでとう', '아버지의 날을 축하합니다', 'С Днём отца']],
  ['bandera', 'Día de la Bandera', fijo(6, 20), 'patrio', 'a sky-blue and white ribbon bunting and a small Argentine flag', ['Feliz Día de la Bandera', 'Flag Day', 'Dia da Bandeira', 'Jour du Drapeau', 'Giornata della Bandiera', 'Tag der Flagge', 'Vlaggendag', 'Dzień Flagi', '国旗日', '国旗の日', '국기의 날', 'День флага']],
  ['independencia', 'Día de la Independencia', fijo(7, 9), 'patrio', 'a sky-blue and white ribbon bunting and a small Argentine flag', ['Feliz Día de la Independencia', 'Independence Day', 'Dia da Independência', "Jour de l'Indépendance", "Giorno dell'Indipendenza", 'Unabhängigkeitstag', 'Onafhankelijkheidsdag', 'Dzień Niepodległości', '独立日', '独立記念日', '독립기념일', 'День независимости']],
  ['amigo', 'Día del Amigo', fijo(7, 20), 'confeti', 'a relaxed table for friends with warm lights', ['Feliz Día del Amigo', 'Happy Friendship Day', 'Feliz Dia do Amigo', "Bonne fête de l'amitié", "Buona Giornata dell'Amicizia", 'Alles Gute zum Tag der Freundschaft', 'Fijne Vriendendag', 'Szczęśliwego Dnia Przyjaciela', '友谊日快乐', '友情の日おめでとう', '우정의 날을 축하합니다', 'С Днём друзей']],
  ['san_martin', 'Paso a la Inmortalidad de San Martín', fijo(8, 17), 'patrio', 'a small Argentine flag', ['Día de San Martín', 'San Martín Day', 'Dia de San Martín', 'Journée San Martín', 'Giornata di San Martín', 'San-Martín-Tag', 'San Martín-dag', 'Dzień San Martína', '圣马丁日', 'サン・マルティン将軍の日', '산마르틴의 날', 'День Сан-Мартина']],
  ['infancias', 'Día de las Infancias', enesimo(8, 0, 3), 'confeti', 'colorful balloons and bright playful details', ['Feliz Día de las Infancias', "Happy Children's Day", 'Feliz Dia das Crianças', 'Bonne fête des enfants', 'Buona festa dei bambini', 'Alles Gute zum Kindertag', 'Fijne Kinderdag', 'Szczęśliwego Dnia Dziecka', '儿童节快乐', '子どもの日おめでとう', '어린이날을 축하합니다', 'С Днём детей']],
  ['diversidad', 'Respeto a la Diversidad Cultural', fijo(10, 12), 'sobrio', 'a warm and welcoming atmosphere', ['Diversidad Cultural', 'Cultural Diversity Day', 'Dia da Diversidade Cultural', 'Journée de la diversité culturelle', 'Giornata della diversità culturale', 'Tag der kulturellen Vielfalt', 'Dag van de culturele diversiteit', 'Dzień Różnorodności Kulturowej', '文化多样性日', '文化多様性の日', '문화 다양성의 날', 'День культурного разнообразия']],
  ['madre', 'Día de la Madre', enesimo(10, 0, 3), 'flores', 'fresh spring flowers, roses and lavender arranged on the garden and a soft warm light', ['Feliz Día de la Madre', "Happy Mother's Day", 'Feliz Dia das Mães', 'Bonne fête des mères', 'Buona festa della mamma', 'Alles Gute zum Muttertag', 'Fijne Moederdag', 'Szczęśliwego Dnia Matki', '母亲节快乐', '母の日おめでとう', '어머니의 날을 축하합니다', 'С Днём матери']],
  ['soberania', 'Día de la Soberanía Nacional', fijo(11, 20), 'patrio', 'a small Argentine flag', ['Soberanía Nacional', 'National Sovereignty Day', 'Dia da Soberania Nacional', 'Journée de la souveraineté nationale', 'Giornata della sovranità nazionale', 'Tag der nationalen Souveränität', 'Dag van de nationale soevereiniteit', 'Dzień Suwerenności Narodowej', '国家主权日', '国家主権の日', '국가 주권의 날', 'День национального суверенитета']],
  ['inmaculada', 'Inmaculada Concepción', fijo(12, 8), 'sobrio', 'a calm and luminous atmosphere with soft light', ['Inmaculada Concepción', 'Immaculate Conception', 'Imaculada Conceição', 'Immaculée Conception', 'Immacolata Concezione', 'Mariä Empfängnis', 'Onbevlekte Ontvangenis', 'Niepokalane Poczęcie', '圣母无原罪日', '無原罪の御宿り', '성모 무염시태', 'Непорочное зачатие']],
  ['nochebuena', 'Nochebuena', fijo(12, 24), 'nieve', 'warm string lights, a Christmas tree with ornaments near the house and a light dusting of snow', ['Feliz Nochebuena', 'Merry Christmas Eve', 'Feliz Véspera de Natal', 'Joyeux réveillon de Noël', 'Buona Vigilia di Natale', 'Frohen Heiligabend', 'Fijne Kerstavond', 'Szczęśliwej Wigilii', '平安夜快乐', '素敵なクリスマスイブを', '즐거운 크리스마스 이브 되세요', 'Счастливого Сочельника']],
  ['navidad', 'Navidad', fijo(12, 25), 'nieve', 'warm string lights, a Christmas tree with ornaments near the house, garlands and a light dusting of snow', ['Feliz Navidad', 'Merry Christmas', 'Feliz Natal', 'Joyeux Noël', 'Buon Natale', 'Frohe Weihnachten', 'Vrolijk Kerstfeest', 'Wesołych Świąt', '圣诞快乐', 'メリークリスマス', '메리 크리스마스', 'С Рождеством']],
  ['fin_anio', 'Fin de año', fijo(12, 31), 'confeti', 'golden fireworks in the night sky and warm festive lights', ['Feliz fin de año', "Happy New Year's Eve", 'Feliz Réveillon', 'Bon réveillon', 'Buon San Silvestro', 'Guten Rutsch', 'Fijne oudejaarsavond', 'Szczęśliwego Sylwestra', '跨年夜快乐', '良いお年を', '즐거운 송년 되세요', 'С наступающим Новым годом']],
]

export const OCASIONES = LISTA.map(([id, nombre, fecha, deco, ia, saludos]) => ({ id, nombre, fecha, deco, ia, saludos: Object.fromEntries(IDIOMAS.map((l, i) => [l, saludos[i]])) }))

// Próxima fecha de cada ocasión a partir de hoy (AAAA-MM-DD), de la más cercana a la más lejana
export function proximas(hoy) {
  const y = Number(hoy.slice(0, 4))
  return OCASIONES.map((o) => {
    let f = o.fecha(y).toISOString().slice(0, 10)
    if (f < hoy) f = o.fecha(y + 1).toISOString().slice(0, 10)
    return { ...o, proxima: f }
  }).sort((a, b) => a.proxima.localeCompare(b.proxima))
}
