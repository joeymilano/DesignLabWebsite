// The static document language also controls the contact form and assistant.
(() => {
  const es = document.documentElement.lang === 'es';
  if (!es && document.documentElement.lang !== 'zh-Hant') return;
  window.labEdition = {
    topics: es ? {
      studio: 'Cuéntanos tu proyecto', ai: 'Desarrollo de una aplicación con IA', industrial: 'Diseño industrial y 3D', branding: 'Identidad visual',
      students: 'Consulta académica', academy: 'Revisión de portafolio', architecture: 'Portafolio de arquitectura',
      product: 'Portafolio de diseño industrial', interaction: 'Portafolio de interacción', production: 'Diseño de portafolio',
      final: 'Proyecto final', course: 'Tutoría de diseño', school: 'Solicitud de admisión', scholarship: 'Solicitud de beca', phd: 'Propuesta doctoral'
    } : {
      studio: '專案委託', ai: 'AI 應用開發詢價', industrial: '工業設計詢價', branding: '品牌設計詢價',
      students: '學生服務諮詢', academy: '留學作品集諮詢', architecture: '建築作品集評圖',
      product: '工業設計作品集諮詢', interaction: '互動設計作品集諮詢', production: '作品集設計詢價',
      final: '畢業製作指導', course: '設計課業輔導', school: '學校申請諮詢', scholarship: '獎學金申請諮詢', phd: '博士研究計畫諮詢'
    },
    fields: es ? {
      studio: ['Producto y usuarios', 'Avances', 'Entregables', 'Fecha prevista', 'Presupuesto y moneda (opcional)'],
      academy: ['Universidad y programa', 'Nivel de estudios', 'Trabajo realizado', 'Duda principal', 'Fecha límite'],
      production: ['Uso del portafolio', 'Material disponible', 'Páginas y formatos', 'Fecha de entrega'],
      scholarship: ['Beca o enlace', 'Universidad', 'Documentos disponibles', 'Fecha límite'],
      school: ['Universidad y programa', 'Nivel de estudios', 'Ayuda que necesitas', 'Fecha límite'],
      final: ['Tema', 'Estado actual', 'Próxima entrega', 'Duda principal'],
      course: ['Asignatura', 'Enunciado', 'Qué has probado', 'Fecha límite']
    } : {
      studio: ['產品與使用者', '目前進度', '交付項目', '預計交件日期', '預算與幣別（選填）'],
      academy: ['目標學校及學系', '申請學位', '現有作品', '想討論的問題', '截止日期'],
      production: ['作品集用途', '現有素材', '委託項目及格式', '交件日期'],
      scholarship: ['獎學金名稱或連結', '學校', '已有資料', '截止日期'],
      school: ['目標學校及學系', '申請學位', '需要協助的部分', '截止日期'],
      final: ['專題方向', '目前進度', '下次評圖日期', '想討論的問題'],
      course: ['課程要求', '已試過的方法', '想討論的問題', '截止日期']
    },
    prompt: fields => es ? 'Escríbenos por correo o WeChat. Incluye estos datos. ' + fields.join(' · ') + '.'
      : '請用電郵或微信告訴我們' + fields.join('、') + '。',
    ask: es ? 'Consultar a Meng' : '問問小夢',
    name: es ? 'Meng' : '小夢',
    assistant: es ? 'Asistente del estudio' : '工作室助理',
    close: es ? 'Cerrar' : '關閉',
    placeholder: es ? 'Escribe tu pregunta…' : '想問小夢甚麼？',
    send: es ? 'Enviar' : '傳送',
    contact: es ? 'Hablar con el equipo →' : '聯絡團隊 →',
    unsure: es ? 'No tengo datos suficientes. Consulta al equipo por correo o WeChat.' : '這個問題需要團隊確認，歡迎用電郵或微信聯絡我們。',
    welcome: es ? 'Soy Meng. ¿Quieres revisar tu portafolio o tienes un producto en mente?' : '我是小夢。想找人看作品集、討論申請，還是委託產品設計？',
    chips: es ? ['¿Cuánto cuesta una revisión?', '¿Pueden ayudarme con una beca?', '¿Cuánto tarda una app con IA?'] : ['作品集怎麼收費？', '可以協助申請獎學金嗎？', '開發 AI 應用要多久？'],
    instructions: es ? 'Eres Meng, asistente de 1% Design Lab en Shanghái. Responde en español, de forma breve. No inventes precios, garantías, resultados ni idiomas de tutoría. Si falta información, sugiere consultar al equipo.'
      : '你是上海 1% Design Lab 的助理小夢。請一律用繁體中文簡短回答。不要自行推測價格、錄取結果、授課語言或做出保證。不確定時請使用者聯絡團隊。',
    knowledge: es ? [
      {k:['beca'], a:'Podemos revisar los criterios, tu carta y los justificantes. Envíanos el enlace de la convocatoria y la fecha límite para cotizar.'},
      {k:['app','aplicación','software'], a:'Una aplicación con IA y una función principal suele llevar 14 días y cuesta 18.000 CNY. Antes confirmamos el alcance y los accesos necesarios.'},
      {k:['industrial','3d','render'], a:'El modelado de una forma definida con 3 a 5 renders parte de 500 CNY. Diseñar la forma de un producto parte de 3.000 CNY.'},
      {k:['revisión','portafolio','precio','cuesta'],a:'La primera conversación de 15 minutos es gratuita. Una consulta puntual parte de 100 CNY. Revisar un proyecto en tres rondas cuesta 8.000 CNY. El diseño y la producción se cotizan aparte.'},
      {k:['admisión','universidad','solicitud'],a:'Te ayudamos a elegir programas, revisar documentos y preparar entrevistas. ¿Qué programa te interesa y cuándo cierra el plazo?'},
      {k:['correo','contacto','wechat'],a:'Escríbenos a super666joey@gmail.com o pulsa el botón de contacto para ver el código de WeChat.'}
    ] : [
      {k:['獎學金','奖学金'],a:'可協助核對資格、申請文件和證明資料。請提供獎學金連結與截止日，團隊會按需要報價。'},
      {k:['開發','开发','應用','app','ai 產品'],a:'一個核心功能的 AI 應用通常需 14 天，費用為人民幣 18,000 元。實際排期視功能和串接需求而定。'},
      {k:['工業設計','3d','渲染'],a:'已有定案造型，建模和 3 至 5 張渲染圖由人民幣 500 元起。產品外形設計由人民幣 3,000 元起。'},
      {k:['畢業','專題','作業','課業'],a:'畢業製作可按階段預約。設計課業單項答疑由人民幣 200 元起，製作另行報價。'},
      {k:['代做','製作','全包'],a:'可委託單項排版、建模、渲染或整套作品集設計，按交付範圍報價。申請前請先核對合作與署名規定。'},
      {k:['作品集','收費','费用','價格','多少钱'],a:'首次溝通 15 分鐘免費。作品集單項指導由人民幣 100 元起，單一專案輔導含三輪修改，費用為人民幣 8,000 元。製作另行報價。'},
      {k:['申請','學校','留學'],a:'可協助選校、檢查申請表和準備面試。請告訴我們目標學系與截止日期。'},
      {k:['微信','聯絡','電郵'],a:'可寄電郵至 super666joey@gmail.com，或按下方按鈕用微信聯絡團隊。'}
    ]
  };
})();
