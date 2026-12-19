/* Generated from frontend/static-scripts/site/weather-widget.ts; edit the source. */
(() => {
    // Provider nulls and blank values represent missing measurements, not zero.
    const optionalNumber = (value) => {
        if (typeof value !== "number" && (typeof value !== "string" || !value.trim()))
            return Number.NaN;
        const number = Number(value);
        return Number.isFinite(number) ? number : Number.NaN;
    };
    const WEATHER_CODE_MAP = {
        0: { icon: "☀️", labels: { de: "klar", ru: "ясно", uk: "ясно" } },
        1: { icon: "🌤️", labels: { de: "haupts. klar", ru: "в основном ясно", uk: "переважно ясно" } },
        2: { icon: "⛅", labels: { de: "wolkig", ru: "переменная облачность", uk: "мінлива хмарність" } },
        3: { icon: "☁️", labels: { de: "bewölkt", ru: "облачно", uk: "хмарно" } },
        45: { icon: "🌫️", labels: { de: "Nebel", ru: "туман", uk: "туман" } },
        48: { icon: "🌫️", labels: { de: "Nebel", ru: "туман", uk: "туман" } },
        51: { icon: "🌦️", labels: { de: "Niesel", ru: "морось", uk: "мряка" } },
        53: { icon: "🌦️", labels: { de: "Niesel", ru: "морось", uk: "мряка" } },
        55: { icon: "🌦️", labels: { de: "Niesel", ru: "морось", uk: "мряка" } },
        56: { icon: "🌧️", labels: { de: "gefrier. Niesel", ru: "ледяная морось", uk: "крижана мряка" } },
        57: { icon: "🌧️", labels: { de: "gefrier. Niesel", ru: "ледяная морось", uk: "крижана мряка" } },
        61: { icon: "🌧️", labels: { de: "Regen", ru: "дождь", uk: "дощ" } },
        63: { icon: "🌧️", labels: { de: "Regen", ru: "дождь", uk: "дощ" } },
        65: { icon: "🌧️", labels: { de: "starker Regen", ru: "сильный дождь", uk: "сильний дощ" } },
        66: { icon: "🌧️", labels: { de: "gefrier. Regen", ru: "ледяной дождь", uk: "крижаний дощ" } },
        67: { icon: "🌧️", labels: { de: "gefrier. Regen", ru: "ледяной дождь", uk: "крижаний дощ" } },
        71: { icon: "❄️", labels: { de: "Schnee", ru: "снег", uk: "сніг" } },
        73: { icon: "❄️", labels: { de: "Schnee", ru: "снег", uk: "сніг" } },
        75: { icon: "❄️", labels: { de: "starker Schnee", ru: "сильный снег", uk: "сильний сніг" } },
        77: { icon: "🌨️", labels: { de: "Schneekörner", ru: "снежная крупа", uk: "снігова крупа" } },
        80: { icon: "🌦️", labels: { de: "Schauer", ru: "ливень", uk: "злива" } },
        81: { icon: "🌦️", labels: { de: "Schauer", ru: "ливень", uk: "злива" } },
        82: { icon: "🌧️", labels: { de: "starker Schauer", ru: "сильный ливень", uk: "сильна злива" } },
        85: { icon: "🌨️", labels: { de: "Schneeschauer", ru: "снегопад", uk: "снігопад" } },
        86: { icon: "🌨️", labels: { de: "Schneeschauer", ru: "сильный снегопад", uk: "сильний снігопад" } },
        95: { icon: "⛈️", labels: { de: "Gewitter", ru: "гроза", uk: "гроза" } },
        96: { icon: "⛈️", labels: { de: "Gewitter", ru: "гроза", uk: "гроза" } },
        99: { icon: "⛈️", labels: { de: "Gewitter", ru: "гроза", uk: "гроза" } },
        default: { icon: "⛅", labels: { de: "unbekannt", ru: "неизвестно", uk: "невідомо" } },
    };
    const DEFAULT_TEXTS = {
        de: {
            loading: "Lädt...",
            load: "Wetter laden",
            refresh: "Wetter aktualisieren",
            search_label: "Ort suchen",
            search_placeholder: "Ort suchen (z. B. Hamburg)",
            default_city: "Hamburg",
            default_not_loaded: "Wetter noch nicht geladen",
            status_idle: "Ort eingeben und Wetter laden.",
            status_searching: "Ort wird gesucht...",
            status_loading: "Wetter wird geladen...",
            status_updated_live: "Aktualisiert",
            status_updated_cache: "Stand",
            status_no_result: "Kein Ort gefunden.",
            status_offline: "Keine Internetverbindung.",
            status_error: "Wetter konnte nicht geladen werden.",
            card_wind: "Wind",
            card_humidity: "Luftfeuchte",
            card_uv: "UV-Index",
            card_precip: "Regenrisiko",
            card_pressure: "Luftdruck",
            hourly_title: "Nächste 24 Stunden",
            today: "Heute",
            max_short: "Max",
            min_short: "Min",
            rain_suffix: "Regen",
            precip_short: "Regen",
            rain_probability: "Regenwahrscheinlichkeit",
            record_high: "Heute maximal",
            record_low: "Heute minimal",
            summary_title: "Heute relevant",
            summary_default: "Heute keine auffälligen Wetterwerte.",
            summary_dry_until: "Voraussichtlich trocken bis",
            summary_rain_now: "Regen aktuell möglich",
            summary_rain_later: "Regen später wahrscheinlich",
            summary_wind: "Wind auffällig",
            summary_uv: "UV hoch",
            summary_cold: "Kaltes Wetter",
            summary_ice: "Glätte möglich",
            summary_ice_from: "Glätte möglich ab",
            tip_clothing: "Kleidung",
            clothing_winter: "warme Jacke, Mütze und Handschuhe",
            clothing_warm: "warme Jacke",
            clothing_light_jacket: "leichte Jacke",
            clothing_light: "leichte Kleidung",
            clothing_umbrella: "Regenschirm",
            clothing_shoes: "feste Schuhe",
            clothing_sun: "Sonnenschutz",
            tip_garden: "Garten",
            garden_frost: "Frostempfindliche Pflanzen schützen.",
            garden_wind: "Töpfe vor Wind sichern.",
            garden_no_watering: "Gießen im Freien nicht nötig.",
            garden_hot: "Morgens oder abends gießen.",
            garden_check: "Erde prüfen, bei Trockenheit gießen.",
            garden_cool: "Pflanzen im Freien brauchen jetzt wenig Wasser.",
            summary_hot: "Hitze einplanen",
            rain_window_title: "Regen-Zeitfenster",
            rain_window_dry: "In den nächsten 24 Stunden kaum Regen.",
            rain_window_peak: "Höchstes Risiko",
            sun_times_title: "Sonnenzeiten",
            sunrise: "Aufgang",
            sunset: "Untergang",
            daylight_hours: "Sonne",
            darkness_hours: "Dunkelheit",
            hours_short: "Std.",
            unit_speed: "km/h",
            unit_pressure: "hPa",
            clock_change: "Zeitumstellung",
            clock_forward: "Die Uhr wird von {from} auf {to} vorgestellt.",
            clock_back: "Die Uhr wird von {from} auf {to} zurückgestellt.",
            daylight: "Tageslicht",
            daylight_longer: "Wintersonnenwende am {date}. Danach werden die Tage wieder länger.",
            daylight_shorter: "Sommersonnenwende am {date}. Danach werden die Tage wieder kürzer.",
            sun_turn: "Morgens & abends",
            turn_since: "Seit etwa",
            turn_from: "Ab etwa",
            sunrise_earlier: "geht die Sonne wieder früher auf.",
            sunrise_later: "geht die Sonne wieder später auf.",
            sunset_later: "geht die Sonne wieder später unter.",
            sunset_earlier: "geht die Sonne wieder früher unter.",
            wind_calm: "ruhig",
            wind_breezy: "böig",
            wind_stormy: "stürmisch",
            wind_from: "aus",
            pressure_low: "niedrig",
            pressure_normal: "normal",
            pressure_high: "hoch",
            health_title: "Gesundheit & Wetter",
            health_intro: "Orientierung für wetterempfindliche Menschen",
            health_low: "Geringe Belastung",
            health_elevated: "Erhöhte Belastung",
            health_high: "Hohe Belastung",
            health_unavailable: "Keine Daten",
            health_loading: "Wird geladen",
            respiratory_title: "Atemwege & Rauchen",
            respiratory_checking: "Luftqualität und Feinstaub werden geprüft.",
            respiratory_low: "Der Aufenthalt im Freien ist für die meisten Menschen unproblematisch. Rauch kann empfindliche Atemwege trotzdem reizen.",
            respiratory_elevated: "Wer empfindliche Atemwege hat, kann das spüren. Im Freien weniger anstrengen und Rauch meiden.",
            respiratory_high: "Das kann die Atemwege deutlich belasten. Möglichst wenig Zeit im Freien verbringen und Anstrengung vermeiden.",
            respiratory_unavailable: "Zur Luftqualität liegen aktuell keine Daten vor. Rauch belastet empfindliche Atemwege unabhängig vom Wetter.",
            pollen_title: "Pollen & Asthma",
            pollen_checking: "Aktuelle Pollendaten werden geprüft.",
            pollen_low: "Von Erle, Birke, Gräsern, Beifuß und Ambrosia fliegen zurzeit kaum Pollen.",
            pollen_present: "Bei Allergie oder allergischem Asthma auf Beschwerden achten und die Zeit im Freien anpassen.",
            pollen_unavailable: "Außerhalb der Pollensaison oder für diesen Ort liegen möglicherweise keine Pollendaten vor.",
            pollen_in_air: "Stärkste Pollenart zurzeit",
            heart_title: "Herz & Kreislauf",
            heart_checking: "Es wird geprüft, ob Hitze oder Kälte den Kreislauf belasten.",
            feels_like: "Gefühlte Temperatur",
            heart_low: "Hitze oder Kälte belasten den Kreislauf zurzeit kaum.",
            heart_unavailable: "Zur gefühlten Temperatur liegen aktuell keine Daten vor.",
            heart_heat: "Wärme kann Herz und Kreislauf zusätzlich fordern. Belastung reduzieren und die ärztlich empfohlene Trinkmenge beachten.",
            heart_heat_high: "Starke Hitze kann Herz und Kreislauf erheblich belasten. Körperliche Anstrengung und direkte Sonne möglichst meiden.",
            heart_cold: "Kälte kann Gefäße verengen und den Kreislauf stärker beanspruchen. Warm halten und Belastung langsam steigern.",
            heart_cold_high: "Starke Kälte kann das Herz-Kreislauf-System deutlich beanspruchen. Intensive Anstrengung im Freien möglichst vermeiden.",
            health_best_title: "Beste Zeit draußen",
            health_best_loading: "Wird berechnet",
            health_best_checking: "Regen, UV, Temperatur, Luftqualität und Pollen werden verglichen.",
            health_best_hint: "Im Vergleich der nächsten 24 Stunden voraussichtlich am günstigsten.",
            health_best_caution: "Kein deutlich günstiges Fenster gefunden. Persönliche Belastungsgrenzen beachten.",
            health_timeline_title: "Belastung in den nächsten 24 Stunden",
            health_timeline_intro: "So stark können Regen, Temperatur, Luft, Pollen und UV-Strahlung den Körper zusammen belasten.",
            health_timeline_load: "Belastung",
            health_timeline_reason: "Grund",
            health_reason_rain: "Regen",
            health_reason_cold: "Kälte",
            health_reason_heat: "Hitze",
            health_reason_air: "Luft",
            health_reason_pollen: "Pollen",
            health_reason_uv: "UV",
            health_timeline_empty: "Für den Verlauf liegen aktuell nicht genügend Daten vor.",
            air_quality: "Luftqualität",
            air_short: "Luft",
            air_good: "gut",
            air_fair: "ordentlich",
            air_moderate: "mäßig",
            air_poor: "schlecht",
            air_very_poor: "sehr schlecht",
            fine_dust: "Feinstaub",
            fine_dust_low: "wenig",
            fine_dust_elevated: "erhöht",
            fine_dust_high: "viel",
            health_timeline_pollen: "Pollen",
            answer_yes: "ja",
            answer_no: "kaum",
            health_level_low: "gering",
            health_level_elevated: "erhöht",
            health_level_high: "hoch",
            health_disclaimer: "Allgemeine Orientierung, keine medizinische Diagnose. Bei akuter Atemnot oder Brustschmerz: 112.",
            humidity_dry: "trocken",
            humidity_ok: "angenehm",
            humidity_humid: "feucht",
            uv_low: "niedrig",
            uv_medium: "mittel",
            uv_high: "hoch",
            uv_unknown: "k.A.",
            precip_likely: "Regen wahrscheinlich",
            precip_low: "gering",
            weather_unknown: "unbekannt",
        },
        ru: {
            loading: "Загрузка...",
            load: "Загрузить погоду",
            refresh: "Обновить погоду",
            search_label: "Введите город",
            search_placeholder: "Введите город, например Hamburg",
            default_city: "Гамбург",
            default_not_loaded: "Погода еще не загружена",
            status_idle: "Введите место и загрузите погоду.",
            status_searching: "Ищем место...",
            status_loading: "Загружаем погоду...",
            status_updated_live: "Обновлено",
            status_updated_cache: "Данные на",
            status_no_result: "Место не найдено.",
            status_offline: "Нет подключения к интернету.",
            status_error: "Не удалось загрузить погоду.",
            card_wind: "Ветер",
            card_humidity: "Влажность",
            card_uv: "УФ-индекс",
            card_precip: "Риск дождя",
            card_pressure: "Атмосферное давление",
            hourly_title: "Ближайшие 24 часа",
            today: "Сегодня",
            max_short: "Макс",
            min_short: "Мин",
            rain_suffix: "дождь",
            precip_short: "Дождь",
            rain_probability: "Вероятность дождя",
            record_high: "Максимум сегодня",
            record_low: "Минимум сегодня",
            summary_title: "Важно сегодня",
            summary_default: "Сегодня без заметных погодных рисков.",
            summary_dry_until: "Скорее всего сухо до",
            summary_rain_now: "Дождь сейчас возможен",
            summary_rain_later: "Дождь позже вероятен",
            summary_wind: "Заметный ветер",
            summary_uv: "Высокий УФ",
            summary_cold: "Холодная погода",
            summary_ice: "Возможен гололёд",
            summary_ice_from: "Возможен гололёд с",
            tip_clothing: "Одежда",
            clothing_winter: "тёплая куртка, шапка и перчатки",
            clothing_warm: "тёплая куртка",
            clothing_light_jacket: "лёгкая куртка",
            clothing_light: "лёгкая одежда",
            clothing_umbrella: "зонт",
            clothing_shoes: "устойчивая обувь",
            clothing_sun: "защита от солнца",
            tip_garden: "Сад",
            garden_frost: "Защитите растения, чувствительные к морозу.",
            garden_wind: "Закрепите горшки от ветра.",
            garden_no_watering: "Полив на улице не нужен.",
            garden_hot: "Поливайте утром или вечером.",
            garden_check: "Проверьте почву, поливайте, если она сухая.",
            garden_cool: "Растениям на улице сейчас нужно мало воды.",
            summary_hot: "Жара возможна",
            rain_window_title: "Период дождя",
            rain_window_dry: "В ближайшие 24 часа дождь маловероятен.",
            rain_window_peak: "Самый высокий риск",
            sun_times_title: "Солнце",
            sunrise: "Восход",
            sunset: "Закат",
            daylight_hours: "Свет",
            darkness_hours: "Темнота",
            hours_short: "ч",
            unit_speed: "км/ч",
            unit_pressure: "гПа",
            clock_change: "Перевод часов",
            clock_forward: "Часы переводят вперёд с {from} на {to}.",
            clock_back: "Часы переводят назад с {from} на {to}.",
            daylight: "Световой день",
            daylight_longer: "Зимнее солнцестояние — {date}. После него дни снова становятся длиннее.",
            daylight_shorter: "Летнее солнцестояние — {date}. После него дни снова становятся короче.",
            sun_turn: "Утром и вечером",
            turn_since: "Примерно с",
            turn_from: "Примерно с",
            sunrise_earlier: "солнце снова встаёт раньше.",
            sunrise_later: "солнце снова встаёт позже.",
            sunset_later: "солнце снова садится позже.",
            sunset_earlier: "солнце снова садится раньше.",
            wind_calm: "спокойно",
            wind_breezy: "порывисто",
            wind_stormy: "штормовой",
            wind_from: "с",
            pressure_low: "низкое",
            pressure_normal: "нормальное",
            pressure_high: "высокое",
            health_title: "Здоровье и погода",
            health_intro: "Ориентир для людей, чувствительных к погоде",
            health_low: "Низкая нагрузка",
            health_elevated: "Повышенная нагрузка",
            health_high: "Высокая нагрузка",
            health_unavailable: "Нет данных",
            health_loading: "Загрузка",
            respiratory_title: "Дыхание и курение",
            respiratory_checking: "Проверяем качество воздуха и мелкодисперсную пыль.",
            respiratory_low: "Для большинства людей прогулки на улице не представляют проблемы. Дым всё равно может раздражать чувствительные дыхательные пути.",
            respiratory_elevated: "Люди с чувствительными дыхательными путями могут это почувствовать. Снизьте нагрузку на улице и избегайте дыма.",
            respiratory_high: "Это может заметно нагружать дыхательные пути. По возможности меньше находитесь на улице и избегайте нагрузок.",
            respiratory_unavailable: "Данных о качестве воздуха сейчас нет. Дым нагружает чувствительные дыхательные пути независимо от погоды.",
            pollen_title: "Пыльца и астма",
            pollen_checking: "Проверяем актуальные данные о пыльце.",
            pollen_low: "Пыльцы ольхи, берёзы, трав, полыни и амброзии сейчас почти нет.",
            pollen_present: "При аллергии или аллергической астме следите за самочувствием и меньше бывайте на улице, если появились симптомы.",
            pollen_unavailable: "Вне сезона пыльцы или для этого места данные могут отсутствовать.",
            pollen_in_air: "Основной источник пыльцы сейчас",
            heart_title: "Сердце и кровообращение",
            heart_checking: "Проверяем, нагружают ли жара или холод кровообращение.",
            feels_like: "Ощущаемая температура",
            heart_low: "Жара или холод сейчас почти не нагружают кровообращение.",
            heart_unavailable: "Данных об ощущаемой температуре сейчас нет.",
            heart_heat: "Жара может дополнительно нагружать сердце и кровообращение. Снизьте нагрузку и соблюдайте назначенный врачом питьевой режим.",
            heart_heat_high: "Сильная жара может значительно нагружать сердце и кровообращение. Избегайте нагрузок и прямого солнца.",
            heart_cold: "Холод может сужать сосуды и усиливать нагрузку на кровообращение. Одевайтесь тепло и увеличивайте нагрузку постепенно.",
            heart_cold_high: "Сильный холод может заметно нагружать сердечно-сосудистую систему. Избегайте интенсивных нагрузок на улице.",
            health_best_title: "Лучшее время на улице",
            health_best_loading: "Рассчитываем",
            health_best_checking: "Сравниваем дождь, УФ, температуру, качество воздуха и пыльцу.",
            health_best_hint: "Предположительно наиболее благоприятное окно в ближайшие 24 часа.",
            health_best_caution: "Явно благоприятного окна не найдено. Учитывайте личные ограничения.",
            health_timeline_title: "Нагрузка на организм в ближайшие 24 часа",
            health_timeline_intro: "Насколько сильно дождь, температура, воздух, пыльца и УФ-излучение вместе могут нагружать организм.",
            health_timeline_load: "Нагрузка",
            health_timeline_reason: "Причина",
            health_reason_rain: "дождь",
            health_reason_cold: "холод",
            health_reason_heat: "жара",
            health_reason_air: "воздух",
            health_reason_pollen: "пыльца",
            health_reason_uv: "УФ",
            health_timeline_empty: "Для прогноза сейчас недостаточно данных.",
            air_quality: "Качество воздуха",
            air_short: "Воздух",
            air_good: "хорошо",
            air_fair: "нормально",
            air_moderate: "средне",
            air_poor: "плохо",
            air_very_poor: "очень плохо",
            fine_dust: "Мелкая пыль",
            fine_dust_low: "мало",
            fine_dust_elevated: "повышено",
            fine_dust_high: "много",
            health_timeline_pollen: "Пыльца",
            answer_yes: "есть",
            answer_no: "почти нет",
            health_level_low: "низкая",
            health_level_elevated: "повышенная",
            health_level_high: "высокая",
            health_disclaimer: "Общая информация, не медицинский диагноз. При одышке или боли в груди звоните 112.",
            humidity_dry: "сухо",
            humidity_ok: "комфортно",
            humidity_humid: "влажно",
            uv_low: "низкий",
            uv_medium: "средний",
            uv_high: "высокий",
            uv_unknown: "н/д",
            precip_likely: "Дождь вероятен",
            precip_low: "низкий риск",
            weather_unknown: "неизвестно",
        },
        uk: {
            loading: "Завантаження...",
            load: "Завантажити погоду",
            refresh: "Оновити погоду",
            search_label: "Шукати місце",
            search_placeholder: "Шукати місце (наприклад, Гамбург)",
            default_city: "Гамбург",
            default_not_loaded: "Погоду ще не завантажено",
            status_idle: "Введіть місце та завантажте погоду.",
            status_searching: "Шукаємо місце...",
            status_loading: "Завантажуємо погоду...",
            status_updated_live: "Оновлено",
            status_updated_cache: "Дані на",
            status_no_result: "Місце не знайдено.",
            status_offline: "Немає з’єднання з інтернетом.",
            status_error: "Не вдалося завантажити погоду.",
            card_wind: "Вітер",
            card_humidity: "Вологість",
            card_uv: "УФ-індекс",
            card_precip: "Ризик дощу",
            card_pressure: "Атмосферний тиск",
            hourly_title: "Найближчі 24 години",
            today: "Сьогодні",
            max_short: "Макс",
            min_short: "Мін",
            rain_suffix: "дощ",
            precip_short: "Дощ",
            rain_probability: "Імовірність дощу",
            record_high: "Максимум сьогодні",
            record_low: "Мінімум сьогодні",
            summary_title: "Важливо сьогодні",
            summary_default: "Сьогодні без помітних погодних ризиків.",
            summary_dry_until: "Імовірно сухо до",
            summary_rain_now: "Зараз можливий дощ",
            summary_rain_later: "Пізніше ймовірний дощ",
            summary_wind: "Помітний вітер",
            summary_uv: "Високий УФ",
            summary_cold: "Холодна погода",
            summary_ice: "Можлива ожеледиця",
            summary_ice_from: "Можлива ожеледиця з",
            tip_clothing: "Одяг",
            clothing_winter: "тепла куртка, шапка й рукавички",
            clothing_warm: "тепла куртка",
            clothing_light_jacket: "легка куртка",
            clothing_light: "легкий одяг",
            clothing_umbrella: "парасолька",
            clothing_shoes: "взуття, що не ковзає",
            clothing_sun: "захист від сонця",
            tip_garden: "Сад",
            garden_frost: "Захистіть рослини, чутливі до морозу.",
            garden_wind: "Закріпіть горщики від вітру.",
            garden_no_watering: "Полив надворі не потрібен.",
            garden_hot: "Поливайте вранці або ввечері.",
            garden_check: "Перевірте ґрунт і полийте, якщо він сухий.",
            garden_cool: "Рослинам надворі зараз потрібно мало води.",
            summary_hot: "Можлива спека",
            rain_window_title: "Період дощу",
            rain_window_dry: "У найближчі 24 години дощ малоймовірний.",
            rain_window_peak: "Найвищий ризик",
            sun_times_title: "Сонце",
            sunrise: "Схід",
            sunset: "Захід",
            daylight_hours: "Світло",
            darkness_hours: "Темрява",
            hours_short: "год",
            unit_speed: "км/год",
            unit_pressure: "гПа",
            clock_change: "Переведення годинника",
            clock_forward: "Годинник переводять уперед з {from} на {to}.",
            clock_back: "Годинник переводять назад з {from} на {to}.",
            daylight: "Світловий день",
            daylight_longer: "Зимове сонцестояння — {date}. Після нього дні знову стають довшими.",
            daylight_shorter: "Літнє сонцестояння — {date}. Після нього дні знову стають коротшими.",
            sun_turn: "Вранці та ввечері",
            turn_since: "Приблизно з",
            turn_from: "Приблизно з",
            sunrise_earlier: "сонце знову сходить раніше.",
            sunrise_later: "сонце знову сходить пізніше.",
            sunset_later: "сонце знову заходить пізніше.",
            sunset_earlier: "сонце знову заходить раніше.",
            wind_calm: "спокійно",
            wind_breezy: "поривчасто",
            wind_stormy: "штормовий",
            wind_from: "вітер",
            pressure_low: "низький",
            pressure_normal: "нормальний",
            pressure_high: "високий",
            health_title: "Здоров’я і погода",
            health_intro: "Орієнтир для людей, чутливих до погоди",
            health_low: "Низьке навантаження",
            health_elevated: "Підвищене навантаження",
            health_high: "Високе навантаження",
            health_unavailable: "Немає даних",
            health_loading: "Завантаження",
            respiratory_title: "Дихання і куріння",
            respiratory_checking: "Перевіряємо якість повітря та дрібнодисперсний пил.",
            respiratory_low: "Для більшості людей перебування надворі не становить проблеми. Дим усе одно може подразнювати чутливі дихальні шляхи.",
            respiratory_elevated: "Люди з чутливими дихальними шляхами можуть це відчути. Зменште навантаження надворі та уникайте диму.",
            respiratory_high: "Це може помітно навантажувати дихальні шляхи. За можливості менше перебувайте надворі та уникайте навантажень.",
            respiratory_unavailable: "Даних про якість повітря зараз немає. Дим навантажує чутливі дихальні шляхи незалежно від погоди.",
            pollen_title: "Пилок і астма",
            pollen_checking: "Перевіряємо актуальні дані про пилок.",
            pollen_low: "Пилку вільхи, берези, трав, полину та амброзії зараз майже немає.",
            pollen_present: "У разі алергії або алергічної астми стежте за самопочуттям і менше бувайте надворі, якщо з’явилися симптоми.",
            pollen_unavailable: "Поза сезоном пилку або для цього місця дані можуть бути відсутні.",
            pollen_in_air: "Основне джерело пилку зараз",
            heart_title: "Серце і кровообіг",
            heart_checking: "Перевіряємо, чи навантажують спека або холод кровообіг.",
            feels_like: "Відчувається як",
            heart_low: "Спека або холод зараз майже не навантажують кровообіг.",
            heart_unavailable: "Даних про відчутну температуру зараз немає.",
            heart_heat: "Тепло може додатково навантажувати серце і кровообіг. Зменште навантаження та дотримуйтеся рекомендованого лікарем питного режиму.",
            heart_heat_high: "Сильна спека може значно навантажувати серце і кровообіг. Уникайте фізичних навантажень і прямого сонця.",
            heart_cold: "Холод може звужувати судини та посилювати навантаження на кровообіг. Одягайтеся тепло і збільшуйте навантаження поступово.",
            heart_cold_high: "Сильний холод може помітно навантажувати серцево-судинну систему. Уникайте інтенсивних навантажень надворі.",
            health_best_title: "Найкращий час надворі",
            health_best_loading: "Розраховуємо",
            health_best_checking: "Порівнюємо дощ, УФ, температуру, якість повітря та пилок.",
            health_best_hint: "Імовірно найсприятливіший час у найближчі 24 години.",
            health_best_caution: "Явно сприятливого часу не знайдено. Зважайте на особисті обмеження.",
            health_timeline_title: "Навантаження на організм у найближчі 24 години",
            health_timeline_intro: "Наскільки сильно дощ, температура, повітря, пилок та УФ-випромінювання разом можуть навантажувати організм.",
            health_timeline_load: "Навантаження",
            health_timeline_reason: "Причина",
            health_reason_rain: "дощ",
            health_reason_cold: "холод",
            health_reason_heat: "спека",
            health_reason_air: "повітря",
            health_reason_pollen: "пилок",
            health_reason_uv: "УФ",
            health_timeline_empty: "Для прогнозу зараз недостатньо даних.",
            air_quality: "Якість повітря",
            air_short: "Повітря",
            air_good: "добре",
            air_fair: "прийнятно",
            air_moderate: "помірно",
            air_poor: "погано",
            air_very_poor: "дуже погано",
            fine_dust: "Дрібний пил",
            fine_dust_low: "мало",
            fine_dust_elevated: "підвищено",
            fine_dust_high: "багато",
            health_timeline_pollen: "Пилок",
            answer_yes: "є",
            answer_no: "майже немає",
            health_level_low: "низьке",
            health_level_elevated: "підвищене",
            health_level_high: "високе",
            health_disclaimer: "Загальна інформація, не медичний діагноз. У разі гострої задишки або болю в грудях телефонуйте 112.",
            humidity_dry: "сухо",
            humidity_ok: "комфортно",
            humidity_humid: "волого",
            uv_low: "низький",
            uv_medium: "середній",
            uv_high: "високий",
            uv_unknown: "н/д",
            precip_likely: "Імовірний дощ",
            precip_low: "низький ризик",
            weather_unknown: "невідомо",
        },
    };
    const LOCALES = { de: "de-DE", ru: "ru-RU", uk: "uk-UA" };
    const LAST_QUERY_KEY = "weather_last_query_v1";
    const LAST_CITY_KEY = "weather_last_city";
    const CACHE_KEY = "weather_cache_v7";
    // Earlier versions kept a list of searched places in these entries.
    const FORMER_HISTORY_KEYS = ["weather_recent_searches_v1", "weather_cache_v6"];
    const CACHE_TTL = 10 * 60 * 1000;
    const REQUIRED_ELEMENT_KEYS = [
        "wrap",
        "searchForm",
        "cityInput",
        "detailsPanel",
        "cityNameEl",
        "timeTextEl",
        "tempNowEl",
        "miniNowEl",
        "rainNowEl",
        "windValueEl",
        "windHintEl",
        "humValueEl",
        "humHintEl",
        "uvValueEl",
        "uvHintEl",
        "precipValueEl",
        "precipHintEl",
        "pressureValueEl",
        "pressureHintEl",
        "respiratoryRiskEl",
        "respiratoryTextEl",
        "pollenRiskEl",
        "pollenTextEl",
        "heartRiskEl",
        "heartTextEl",
        "healthBestValueEl",
        "healthBestHintEl",
        "healthTimelineEl",
        "forecastEl",
        "hourlyBox",
        "hourlyStrip",
    ];
    const hasRequiredElements = (elements) => REQUIRED_ELEMENT_KEYS.every((key) => Boolean(elements[key]));
    const getWeatherWidgetElements = (widget) => ({
        wrap: widget?.querySelector(".weather-widget-grid"),
        searchForm: widget?.querySelector(".weather-search-form"),
        cityInput: widget?.querySelector("#cityInput"),
        statusMsg: widget?.querySelector("#statusMsg"),
        loadBtn: widget?.querySelector("#loadBtn"),
        detailsPanel: widget?.querySelector("#weatherDetails"),
        cityNameEl: widget?.querySelector("#cityName"),
        timeTextEl: widget?.querySelector("#timeText"),
        tempNowEl: widget?.querySelector("#tempNow"),
        miniNowEl: widget?.querySelector("#miniNow"),
        rainNowEl: widget?.querySelector("#rainNow"),
        windLabelEl: widget?.querySelector("#windLabel"),
        humidityLabelEl: widget?.querySelector("#humidityLabel"),
        uvLabelEl: widget?.querySelector("#uvLabel"),
        precipLabelEl: widget?.querySelector("#precipLabel"),
        pressureLabelEl: widget?.querySelector("#pressureLabel"),
        windValueEl: widget?.querySelector("#windValue"),
        windHintEl: widget?.querySelector("#windHint"),
        humValueEl: widget?.querySelector("#humValue"),
        humHintEl: widget?.querySelector("#humHint"),
        uvValueEl: widget?.querySelector("#uvValue"),
        uvHintEl: widget?.querySelector("#uvHint"),
        precipValueEl: widget?.querySelector("#precipValue"),
        precipHintEl: widget?.querySelector("#precipHint"),
        pressureValueEl: widget?.querySelector("#pressureValue"),
        pressureHintEl: widget?.querySelector("#pressureHint"),
        healthTitleEl: widget?.querySelector("#healthTitle"),
        healthIntroEl: widget?.querySelector("#healthIntro"),
        respiratoryTitleEl: widget?.querySelector("#respiratoryTitle"),
        respiratoryRiskEl: widget?.querySelector("#respiratoryRisk"),
        respiratoryTextEl: widget?.querySelector("#respiratoryText"),
        pollenTitleEl: widget?.querySelector("#pollenTitle"),
        pollenRiskEl: widget?.querySelector("#pollenRisk"),
        pollenTextEl: widget?.querySelector("#pollenText"),
        heartTitleEl: widget?.querySelector("#heartTitle"),
        heartRiskEl: widget?.querySelector("#heartRisk"),
        heartTextEl: widget?.querySelector("#heartText"),
        healthBestTitleEl: widget?.querySelector("#healthBestTitle"),
        healthBestValueEl: widget?.querySelector("#healthBestValue"),
        healthBestHintEl: widget?.querySelector("#healthBestHint"),
        healthTimelineTitleEl: widget?.querySelector("#healthTimelineTitle"),
        healthTimelineIntroEl: widget?.querySelector("#healthTimelineIntro"),
        healthTimelineEl: widget?.querySelector("#healthTimeline"),
        healthDisclaimerEl: widget?.querySelector("#healthDisclaimer"),
        forecastEl: widget?.querySelector("#forecast"),
        forecastListEl: widget?.querySelector("#forecastList"),
        hourlyBox: widget?.querySelector("#hourlyBox"),
        hourlyTitleEl: widget?.querySelector("#hourlyTitle"),
        hourlyStrip: widget?.querySelector("#hourlyStrip"),
        weatherInsightsEl: widget?.querySelector("#weatherInsights"),
        weatherSummaryLabelEl: widget?.querySelector("#weatherSummaryLabel"),
        weatherSummaryTextEl: widget?.querySelector("#weatherSummaryText"),
        clothingTipEl: widget?.querySelector("#clothingTip"),
        gardenTipEl: widget?.querySelector("#gardenTip"),
        clockChangeTipEl: widget?.querySelector("#clockChangeTip"),
        daylightTipEl: widget?.querySelector("#daylightTip"),
        sunTurnTipEl: widget?.querySelector("#sunTurnTip"),
        rainWindowLabelEl: widget?.querySelector("#rainWindowLabel"),
        rainWindowValueEl: widget?.querySelector("#rainWindowValue"),
        rainWindowHintEl: widget?.querySelector("#rainWindowHint"),
        sunTimesLabelEl: widget?.querySelector("#sunTimesLabel"),
        sunTimesValueEl: widget?.querySelector("#sunTimesValue"),
        sunTimesHintEl: widget?.querySelector("#sunTimesHint"),
    });
    const initWeatherWidget = (widget) => {
        if (!widget || widget.dataset.weatherWidgetInitialized === "true") {
            return;
        }
        widget.dataset.weatherWidgetInitialized = "true";
        const elements = getWeatherWidgetElements(widget);
        if (!hasRequiredElements(elements)) {
            return;
        }
        const { wrap, searchForm, cityInput, statusMsg, loadBtn, detailsPanel, cityNameEl, timeTextEl, tempNowEl, miniNowEl, rainNowEl, windLabelEl, humidityLabelEl, uvLabelEl, precipLabelEl, pressureLabelEl, windValueEl, windHintEl, humValueEl, humHintEl, uvValueEl, uvHintEl, precipValueEl, precipHintEl, pressureValueEl, pressureHintEl, healthTitleEl, healthIntroEl, respiratoryTitleEl, respiratoryRiskEl, respiratoryTextEl, pollenTitleEl, pollenRiskEl, pollenTextEl, heartTitleEl, heartRiskEl, heartTextEl, healthBestTitleEl, healthBestValueEl, healthBestHintEl, healthTimelineTitleEl, healthTimelineIntroEl, healthTimelineEl, healthDisclaimerEl, forecastEl, forecastListEl, hourlyBox, hourlyTitleEl, hourlyStrip, weatherInsightsEl, weatherSummaryLabelEl, weatherSummaryTextEl, clothingTipEl, gardenTipEl, clockChangeTipEl, daylightTipEl, sunTurnTipEl, rainWindowLabelEl, rainWindowValueEl, rainWindowHintEl, sunTimesLabelEl, sunTimesValueEl, sunTimesHintEl, } = elements;
        let widgetInitialized = false;
        let loading = false;
        let controller = null;
        let typingTimer = null;
        let forceRefresh = null;
        let lastLoadedQuery = "";
        let latestPayload = null;
        let latestStatus = { type: "idle" };
        const autoSearchOnInit = widget.dataset.autoSearch === "true";
        const readStorage = (key) => {
            try {
                return localStorage.getItem(key);
            }
            catch (err) {
                return null;
            }
        };
        const writeStorage = (key, value) => {
            try {
                localStorage.setItem(key, value);
            }
            catch (err) {
                /* localStorage can be unavailable */
            }
        };
        const removeStorage = (key) => {
            try {
                localStorage.removeItem(key);
            }
            catch (err) {
                /* ignore */
            }
        };
        const normalizeQuery = (value) => String(value || "")
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();
        const getCurrentLang = () => {
            const hinted = (document.documentElement.lang || window.PREFERRED_LANG || "de")
                .toLowerCase()
                .slice(0, 2);
            return DEFAULT_TEXTS[hinted] ? hinted : "de";
        };
        const getCurrentLocale = () => LOCALES[getCurrentLang()];
        const getWeatherTexts = () => {
            const lang = getCurrentLang();
            const translated = window.TRANSLATIONS?.[lang]?.weather || {};
            return {
                ...DEFAULT_TEXTS.de,
                ...(DEFAULT_TEXTS[lang] || {}),
                ...translated,
            };
        };
        const getWeatherMeta = (code) => {
            const lang = getCurrentLang();
            const texts = getWeatherTexts();
            const entry = WEATHER_CODE_MAP[code] || WEATHER_CODE_MAP.default;
            return {
                icon: entry.icon,
                label: entry.labels[lang] || entry.labels.de || texts.weather_unknown,
            };
        };
        const parseApiLocalDateTime = (iso, utcOffsetSeconds = 0) => {
            if (!iso || typeof iso !== "string")
                return null;
            const utcBase = Date.parse(`${iso}Z`);
            if (Number.isNaN(utcBase))
                return null;
            return new Date(utcBase - utcOffsetSeconds * 1000);
        };
        const formatClock = (date, timeZone) => {
            if (!(date instanceof Date) || Number.isNaN(date.getTime()))
                return "--:--";
            return new Intl.DateTimeFormat(getCurrentLocale(), {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: timeZone || undefined,
            }).format(date);
        };
        const formatDateTime = (date, timeZone) => {
            if (!(date instanceof Date) || Number.isNaN(date.getTime()))
                return "";
            return new Intl.DateTimeFormat(getCurrentLocale(), {
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
                timeZone: timeZone || undefined,
            }).format(date);
        };
        const formatDayName = (isoDate, idx) => {
            const texts = getWeatherTexts();
            if (idx === 0)
                return texts.today;
            const parsed = new Date(`${isoDate}T12:00:00`);
            if (Number.isNaN(parsed.getTime()))
                return isoDate;
            return new Intl.DateTimeFormat(getCurrentLocale(), {
                weekday: "short",
            }).format(parsed);
        };
        const formatPercent = (value) => {
            const numeric = optionalNumber(value);
            return Number.isFinite(numeric) ? `${Math.round(numeric)}\u00a0%` : "--";
        };
        const formatTemperature = (value) => {
            const numeric = optionalNumber(value);
            return Number.isFinite(numeric) ? `${Math.round(numeric)}°`.replace("-", "\u2212") : "--";
        };
        const formatWindDirection = (value) => {
            const degrees = optionalNumber(value);
            if (!Number.isFinite(degrees))
                return null;
            const lang = getCurrentLang();
            const directions = {
                de: [
                    ["N", "Norden"],
                    ["NO", "Nordosten"],
                    ["O", "Osten"],
                    ["SO", "Südosten"],
                    ["S", "Süden"],
                    ["SW", "Südwesten"],
                    ["W", "Westen"],
                    ["NW", "Nordwesten"],
                ],
                ru: [
                    ["С", "севера"],
                    ["СВ", "северо-востока"],
                    ["В", "востока"],
                    ["ЮВ", "юго-востока"],
                    ["Ю", "юга"],
                    ["ЮЗ", "юго-запада"],
                    ["З", "запада"],
                    ["СЗ", "северо-запада"],
                ],
                uk: [
                    ["Пн", "північний"],
                    ["ПнСх", "північно-східний"],
                    ["Сх", "східний"],
                    ["ПдСх", "південно-східний"],
                    ["Пд", "південний"],
                    ["ПдЗх", "південно-західний"],
                    ["Зх", "західний"],
                    ["ПнЗх", "північно-західний"],
                ],
            };
            const normalized = ((degrees % 360) + 360) % 360;
            const options = directions[lang] || directions.de;
            return options[Math.round(normalized / 45) % options.length];
        };
        const formatDurationHours = (milliseconds) => {
            const numeric = optionalNumber(milliseconds);
            if (!Number.isFinite(numeric) || numeric < 0)
                return "--";
            const hours = numeric / (60 * 60 * 1000);
            return new Intl.NumberFormat(getCurrentLocale(), {
                maximumFractionDigits: 1,
                minimumFractionDigits: hours < 10 ? 1 : 0,
            }).format(hours);
        };
        const buildPlaceLabel = (place) => {
            const hasRegion = Boolean(String(place?.admin1 || "").trim());
            const parts = [place?.name, place?.admin1, hasRegion ? "" : place?.country]
                .map((part) => String(part || "").trim())
                .filter(Boolean);
            // The Ukrainian place data spells Hamburg with "ґ" and would show it twice.
            const names = parts.map((part) => part === "Гамбурґ" ? "Гамбург" : part);
            return [...new Set(names)].join(", ") || getWeatherTexts().default_city;
        };
        // Only the place shown last is kept, never a list of earlier searches.
        const readCache = (query) => {
            try {
                const cached = JSON.parse(readStorage(CACHE_KEY) || "null");
                if (!cached?.ts || Date.now() - cached.ts > CACHE_TTL)
                    return null;
                // The place name was fetched in the language of that visit.
                if (cached.lang !== getCurrentLang())
                    return null;
                return normalizeQuery(cached.query) === normalizeQuery(query) ? cached : null;
            }
            catch (err) {
                removeStorage(CACHE_KEY);
                return null;
            }
        };
        const writeCache = (query, payload) => {
            writeStorage(CACHE_KEY, JSON.stringify({ ...payload, query, lang: getCurrentLang() }));
        };
        const getButtonLabels = () => {
            const texts = getWeatherTexts();
            return {
                loading: texts.loading_button || texts.loading,
                load: texts.load_button || texts.load,
                refresh: texts.refresh_button || texts.refresh,
            };
        };
        const syncButtonLabels = () => {
            if (!loadBtn)
                return;
            const labels = getButtonLabels();
            const label = loading ? labels.loading : widgetInitialized ? labels.refresh : labels.load;
            const textTarget = loadBtn.querySelector(".text");
            if (textTarget) {
                textTarget.textContent = label;
            }
            else {
                loadBtn.textContent = label;
            }
        };
        const setLoading = (state) => {
            loading = state;
            if (loadBtn) {
                loadBtn.disabled = state;
            }
            wrap.setAttribute("aria-busy", state ? "true" : "false");
            syncButtonLabels();
        };
        const setStatusState = (type, payload = {}) => {
            latestStatus = { type, ...payload };
            const texts = getWeatherTexts();
            let message = "";
            if (type === "updated_live") {
                message = `${texts.status_updated_live}: ${formatClock(new Date(payload.updatedAt || Date.now()), payload.timeZone)}`;
            }
            else if (type === "updated_cache") {
                message = `${texts.status_updated_cache}: ${formatClock(new Date(payload.updatedAt || Date.now()), payload.timeZone)}`;
            }
            else if (type === "searching") {
                message = texts.status_searching;
            }
            else if (type === "loading") {
                message = texts.status_loading;
            }
            else if (type === "no_result") {
                message = texts.status_no_result;
            }
            else if (type === "offline") {
                message = texts.status_offline;
            }
            else if (type === "error") {
                message = payload.message || texts.status_error;
            }
            else {
                message = texts.status_idle;
            }
            widget.dataset.status = type;
            if (statusMsg) {
                statusMsg.textContent = message;
            }
        };
        const getHourlySnapshot = (currentTimeIso, hourly, utcOffsetSeconds) => {
            const currentDate = parseApiLocalDateTime(currentTimeIso, utcOffsetSeconds);
            if (!currentDate || !hourly?.time?.length)
                return {};
            let bestIndex = -1;
            let bestDelta = Infinity;
            hourly.time.forEach((hourIso, idx) => {
                const hourDate = parseApiLocalDateTime(hourIso, utcOffsetSeconds);
                if (!hourDate)
                    return;
                const delta = Math.abs(hourDate.getTime() - currentDate.getTime());
                if (delta < bestDelta) {
                    bestDelta = delta;
                    bestIndex = idx;
                }
            });
            if (bestIndex < 0)
                return {};
            return {
                probability: hourly.precipitation_probability?.[bestIndex],
                precipitation: hourly.precipitation?.[bestIndex],
                weatherCode: hourly.weather_code?.[bestIndex],
            };
        };
        const getUpcomingHourlyItems = (payload, limit = 24) => {
            const { current, hourly, timezone, utcOffsetSeconds } = payload;
            if (!hourly?.time?.length)
                return [];
            const currentDate = parseApiLocalDateTime(current?.time, utcOffsetSeconds);
            const currentTs = currentDate?.getTime() || Date.now();
            const items = [];
            hourly.time.forEach((isoTime, idx) => {
                if (items.length >= limit)
                    return;
                const hourDate = parseApiLocalDateTime(isoTime, utcOffsetSeconds);
                if (!hourDate)
                    return;
                if (hourDate.getTime() < currentTs - 60 * 60 * 1000)
                    return;
                items.push({
                    date: hourDate,
                    time: formatClock(hourDate, timezone),
                    probability: optionalNumber(hourly.precipitation_probability?.[idx]),
                    precipitation: optionalNumber(hourly.precipitation?.[idx]),
                    temp: optionalNumber(hourly.temperature_2m?.[idx]),
                    apparent: optionalNumber(hourly.apparent_temperature?.[idx] ?? hourly.temperature_2m?.[idx]),
                    uv: optionalNumber(hourly.uv_index?.[idx]),
                    weatherCode: hourly.weather_code?.[idx],
                    wind: optionalNumber(hourly.wind_speed_10m?.[idx]),
                });
            });
            return items;
        };
        const getRainWindow = (payload) => {
            const items = getUpcomingHourlyItems(payload, 24);
            const rainyIndex = items.findIndex((item) => Number.isFinite(item.probability) && item.probability >= 45 ||
                Number.isFinite(item.precipitation) && item.precipitation >= 0.2);
            const peak = items.reduce((best, item) => {
                const probability = item.probability;
                return Number.isFinite(probability) && probability > best.probability
                    ? { ...item, probability } : best;
            }, { probability: -1, time: "" });
            if (rainyIndex < 0) {
                return { hasRain: false, available: items.some((item) => Number.isFinite(item.probability) || Number.isFinite(item.precipitation)), peak };
            }
            let endIndex = rainyIndex;
            for (let idx = rainyIndex + 1; idx < items.length; idx += 1) {
                const item = items[idx];
                const isRainy = Number.isFinite(item.probability) && item.probability >= 45 ||
                    Number.isFinite(item.precipitation) && item.precipitation >= 0.2;
                if (!isRainy)
                    break;
                endIndex = idx;
            }
            return {
                hasRain: true,
                available: true,
                start: items[rainyIndex],
                end: items[endIndex],
                peak,
            };
        };
        const isWetHour = (item) => Number.isFinite(item.precipitation) && item.precipitation >= 0.1;
        const isSnowHour = (item) => [71, 73, 75, 77, 85, 86].includes(Number(item.weatherCode));
        /** First hour with freezing rain, snow near zero, or frost after rain. */
        const findIceIndex = (items) => {
            let wetBefore = false;
            return items.findIndex((item) => {
                const wet = isWetHour(item) || isSnowHour(item);
                wetBefore ||= wet;
                if ([56, 57, 66, 67].includes(Number(item.weatherCode)))
                    return true;
                if (!Number.isFinite(item.temp))
                    return false;
                return (wet && item.temp <= 1) || (wetBefore && item.temp <= 0);
            });
        };
        const getClothingTip = (items, texts) => {
            const apparent = items.map((item) => item.apparent).filter(Number.isFinite);
            if (!apparent.length)
                return "";
            const coldest = Math.min(...apparent);
            const parts = [
                coldest <= 0 ? texts.clothing_winter
                    : coldest <= 10 ? texts.clothing_warm
                        : coldest <= 16 ? texts.clothing_light_jacket
                            : texts.clothing_light,
            ];
            if (items.some((item) => !isSnowHour(item) && (item.probability >= 45 || item.precipitation >= 0.2))) {
                parts.push(texts.clothing_umbrella);
            }
            if (findIceIndex(items) >= 0 || items.some(isSnowHour))
                parts.push(texts.clothing_shoes);
            if (items.some((item) => item.uv >= 3))
                parts.push(texts.clothing_sun);
            const tip = parts.join(", ");
            return tip.charAt(0).toUpperCase() + tip.slice(1);
        };
        const getGardenTip = (items, texts) => {
            const temps = items.map((item) => item.temp).filter(Number.isFinite);
            if (!temps.length)
                return "";
            const warmest = Math.max(...temps);
            const rainTotal = items.reduce((sum, item) => sum + (Number.isFinite(item.precipitation) ? item.precipitation : 0), 0);
            const tips = [];
            // Ground frost can form while the air at 2 m is still slightly above zero.
            if (Math.min(...temps) <= 2)
                tips.push(texts.garden_frost);
            if (items.some((item) => item.wind >= 40))
                tips.push(texts.garden_wind);
            tips.push(rainTotal >= 5 ? texts.garden_no_watering
                : warmest >= 25 ? texts.garden_hot
                    : warmest >= 10 ? texts.garden_check
                        : texts.garden_cool);
            return tips.join(" ");
        };
        /** Next daylight saving change at the place itself; empty where clocks never change. */
        const getClockChangeTip = (payload, texts) => {
            if (!payload.timezone)
                return "";
            const minute = 60 * 1000;
            const day = 24 * 60 * minute;
            const localParts = new Intl.DateTimeFormat("en-US", {
                timeZone: payload.timezone,
                hourCycle: "h23",
                year: "numeric",
                month: "numeric",
                day: "numeric",
                hour: "numeric",
                minute: "numeric",
            });
            const offsetAt = (ts) => {
                const part = Object.fromEntries(localParts.formatToParts(ts).map(({ type, value }) => [type, Number(value)]));
                return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute) - ts;
            };
            const now = parseApiLocalDateTime(payload.current?.time, payload.utcOffsetSeconds)?.getTime() || Date.now();
            let before = Math.floor(now / minute) * minute;
            const oldOffset = offsetAt(before);
            const end = before + 366 * day;
            while (before < end && offsetAt(before + day) === oldOffset)
                before += day;
            if (before >= end)
                return "";
            let after = before + day;
            while (after - before > minute) {
                const middle = before + Math.floor((after - before) / 2 / minute) * minute;
                if (offsetAt(middle) === oldOffset)
                    before = middle;
                else
                    after = middle;
            }
            const newOffset = offsetAt(after);
            const clock = (offset) => new Date(after + offset).toISOString().slice(11, 16);
            const date = new Intl.DateTimeFormat(getCurrentLocale(), {
                weekday: "short",
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: payload.timezone,
            }).format(after);
            const sentence = (newOffset > oldOffset ? texts.clock_forward : texts.clock_back)
                .replace("{from}", clock(oldOffset))
                .replace("{to}", clock(newOffset));
            return `${date}${date.endsWith(".") ? "" : "."} ${sentence}`;
        };
        /** Solstice moment in UTC: Meeus' mean formula, within about a quarter of an hour. */
        const solsticeAt = (year, june) => {
            const y = (year - 2000) / 1000;
            const julianDay = june
                ? 2451716.56767 + 365241.62603 * y + 0.00325 * y ** 2 + 0.00888 * y ** 3 - 0.0003 * y ** 4
                : 2451900.05952 + 365242.74049 * y - 0.06223 * y ** 2 - 0.00823 * y ** 3 + 0.00032 * y ** 4;
            return (julianDay - 2440587.5) * 24 * 60 * 60 * 1000;
        };
        /** Next solstice, after which the days get longer or shorter again at the place. */
        const getDaylightTip = (payload, texts) => {
            const latitude = optionalNumber(payload.latitude);
            // Close to the equator the length of the day hardly changes.
            if (!payload.timezone || !Number.isFinite(latitude) || Math.abs(latitude) < 2)
                return "";
            const now = parseApiLocalDateTime(payload.current?.time, payload.utcOffsetSeconds)?.getTime() || Date.now();
            const year = new Date(now).getUTCFullYear();
            const next = [[year, true], [year, false], [year + 1, true]]
                .map(([solsticeYear, june]) => ({ at: solsticeAt(solsticeYear, june), june: june }))
                .find(({ at }) => at > now);
            const date = new Intl.DateTimeFormat(getCurrentLocale(), {
                weekday: "short",
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: payload.timezone,
            }).format(next.at);
            // In the south the June solstice is the shortest day.
            const longer = next.june === latitude < 0;
            // "2026 г." already ends with a full stop.
            return (longer ? texts.daylight_longer : texts.daylight_shorter)
                .replace("{date}.", date.endsWith(".") ? date : `${date}.`);
        };
        /**
         * Sunrise and sunset in UTC minutes for a UTC day (NOAA approximation, about a
         * minute). Their clock times turn a few days apart, not at the solstice itself.
         */
        const sunEventsOn = (dayStart, latitude, longitude) => {
            const start = new Date(dayStart);
            const year = start.getUTCFullYear();
            const length = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
            const g = 2 * Math.PI / length * ((dayStart - Date.UTC(year, 0, 1)) / 86400000 + 0.5);
            const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
                - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
            const declination = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
                - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
                - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
            const phi = latitude * Math.PI / 180;
            const hourAngle = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(phi) * Math.cos(declination))
                - Math.tan(phi) * Math.tan(declination)) * 180 / Math.PI;
            return {
                sunrise: 720 - 4 * (longitude + hourAngle) - equation,
                sunset: 720 - 4 * (longitude - hourAngle) - equation,
            };
        };
        /** When sunrise or sunset turned or turns earlier or later again; the turn is flat, so about. */
        const getSunTurnTip = (payload, texts) => {
            const latitude = optionalNumber(payload.latitude);
            const longitude = optionalNumber(payload.longitude);
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude))
                return "";
            const now = parseApiLocalDateTime(payload.current?.time, payload.utcOffsetSeconds)?.getTime() || Date.now();
            const today = Math.floor((now + (payload.utcOffsetSeconds || 0) * 1000) / 86400000) * 86400000;
            const days = Array.from({ length: 31 + 370 }, (_, index) => today + (index - 31) * 86400000);
            const events = days.map(day => sunEventsOn(day, latitude, longitude));
            // Polar day or night: no sunrise or sunset whose clock time could turn.
            if (events.some(({ sunrise, sunset }) => !Number.isFinite(sunrise) || !Number.isFinite(sunset)))
                return "";
            const date = (index) => new Intl.DateTimeFormat(getCurrentLocale(), {
                day: "numeric", month: "long", timeZone: "UTC",
            }).format(days[index]);
            return ["sunrise", "sunset"].map(event => {
                const step = (index) => Math.sign(events[index + 1][event] - events[index][event]);
                const turns = days.slice(1, -1).map((_, offset) => offset + 1).filter(index => step(index) !== step(index - 1));
                // A recent turn is still news; otherwise the next one is announced.
                const index = turns.filter(turn => turn <= 31).pop() ?? turns.find(turn => turn > 31);
                if (index === undefined)
                    return null;
                const later = step(index) > 0;
                const sentence = texts[`${event}_${later ? "later" : "earlier"}`];
                return { index, text: `${index <= 31 ? texts.turn_since : texts.turn_from} ${date(index)} ${sentence}` };
            }).filter(Boolean).sort((first, second) => first.index - second.index).map(({ text }) => text).join(" ");
        };
        const renderTip = (element, label, tip) => {
            if (!element)
                return;
            const title = document.createElement("strong");
            title.textContent = `${label}:`;
            element.replaceChildren(title, ` ${tip}`);
            element.hidden = !tip;
        };
        const renderInsights = (payload) => {
            if (!weatherInsightsEl ||
                !weatherSummaryTextEl ||
                !rainWindowValueEl ||
                !rainWindowHintEl ||
                !sunTimesValueEl ||
                !sunTimesHintEl) {
                return;
            }
            const texts = getWeatherTexts();
            const { current, daily, timezone, utcOffsetSeconds } = payload;
            const rainWindow = getRainWindow(payload);
            const currentSnapshot = getHourlySnapshot(current?.time, payload.hourly, utcOffsetSeconds);
            const precipChance = currentSnapshot.probability ??
                daily?.precipitation_probability_max?.[0] ??
                null;
            const wind = optionalNumber(current?.wind_speed_10m);
            const uv = optionalNumber(current?.uv_index ?? daily?.uv_index_max?.[0]);
            const apparent = optionalNumber(current?.apparent_temperature ?? current?.temperature_2m);
            const summary = [];
            const dayItems = getUpcomingHourlyItems(payload, 24);
            const nextItems = dayItems.slice(0, 12);
            const iceIndex = findIceIndex(nextItems);
            if (iceIndex >= 0) {
                summary.push(iceIndex === 0 ? texts.summary_ice : `${texts.summary_ice_from}\u00a0${nextItems[iceIndex].time}`);
            }
            if (optionalNumber(precipChance) >= 55) {
                summary.push(texts.summary_rain_now);
            }
            else if (rainWindow.hasRain) {
                summary.push(`${texts.summary_dry_until} ${rainWindow.start.time}`);
            }
            if (Number.isFinite(wind) && wind >= 28)
                summary.push(texts.summary_wind);
            if (Number.isFinite(uv) && uv >= 6)
                summary.push(texts.summary_uv);
            if (Number.isFinite(apparent) && apparent <= 6)
                summary.push(texts.summary_cold);
            if (Number.isFinite(apparent) && apparent >= 29)
                summary.push(texts.summary_hot);
            if (weatherSummaryLabelEl)
                weatherSummaryLabelEl.textContent = texts.summary_title;
            const hasSummaryData = [wind, uv, apparent].some(Number.isFinite) || rainWindow.available;
            weatherSummaryTextEl.textContent = summary.slice(0, 3).join(" • ") || (hasSummaryData ? texts.summary_default : texts.health_unavailable);
            renderTip(clockChangeTipEl, texts.clock_change, getClockChangeTip(payload, texts));
            renderTip(daylightTipEl, texts.daylight, getDaylightTip(payload, texts));
            renderTip(sunTurnTipEl, texts.sun_turn, getSunTurnTip(payload, texts));
            renderTip(clothingTipEl, texts.tip_clothing, getClothingTip(nextItems, texts));
            renderTip(gardenTipEl, texts.tip_garden, getGardenTip(dayItems, texts));
            if (rainWindowLabelEl)
                rainWindowLabelEl.textContent = texts.rain_window_title;
            if (rainWindow.hasRain) {
                rainWindowValueEl.textContent =
                    rainWindow.start.time === rainWindow.end.time
                        ? rainWindow.start.time
                        : `${rainWindow.start.time}–${rainWindow.end.time}`;
            }
            else {
                rainWindowValueEl.textContent = rainWindow.available ? texts.rain_window_dry : texts.health_unavailable;
            }
            rainWindowHintEl.textContent =
                rainWindow.peak?.probability >= 0
                    ? `${texts.rain_window_peak}: ${rainWindow.peak.time} (${formatPercent(rainWindow.peak.probability)})`
                    : "";
            const sunrise = parseApiLocalDateTime(daily?.sunrise?.[0], utcOffsetSeconds);
            const sunset = parseApiLocalDateTime(daily?.sunset?.[0], utcOffsetSeconds);
            if (sunTimesLabelEl)
                sunTimesLabelEl.textContent = texts.sun_times_title;
            sunTimesValueEl.textContent =
                `${texts.sunrise}:\u00a0${formatClock(sunrise, timezone)} • ` +
                    `${texts.sunset}:\u00a0${formatClock(sunset, timezone)}`;
            const daylightMs = sunrise && sunset && sunset.getTime() > sunrise.getTime()
                ? sunset.getTime() - sunrise.getTime()
                : null;
            sunTimesHintEl.textContent =
                daylightMs !== null
                    ? `${texts.daylight_hours}:\u00a0${formatDurationHours(daylightMs)}\u00a0${texts.hours_short} • ` +
                        `${texts.darkness_hours}:\u00a0${formatDurationHours(24 * 60 * 60 * 1000 - daylightMs)}\u00a0${texts.hours_short}`
                    : timezone || "";
            weatherInsightsEl.classList.remove("hidden");
        };
        const renderCurrent = (payload) => {
            const texts = getWeatherTexts();
            const { current, daily, hourly, city, timezone, utcOffsetSeconds } = payload;
            const currentSnapshot = getHourlySnapshot(current?.time, hourly, utcOffsetSeconds);
            const weather = getWeatherMeta(currentSnapshot.weatherCode ?? current?.weather_code);
            const currentDate = parseApiLocalDateTime(current?.time, utcOffsetSeconds);
            const precipChance = currentSnapshot.probability ??
                daily?.precipitation_probability_max?.[0] ??
                null;
            const uv = current?.uv_index ?? daily?.uv_index_max?.[0];
            const humidity = optionalNumber(current?.relative_humidity_2m);
            const wind = optionalNumber(current?.wind_speed_10m);
            const windDirection = formatWindDirection(current?.wind_direction_10m);
            const pressure = optionalNumber(current?.pressure_msl);
            cityNameEl.textContent = city;
            timeTextEl.textContent = `${formatDateTime(currentDate, timezone)} • ${weather.label}`;
            tempNowEl.textContent = formatTemperature(current?.temperature_2m);
            miniNowEl.innerHTML =
                `${texts.max_short}: ${formatTemperature(daily?.temperature_2m_max?.[0])} • ` +
                    `${texts.min_short}: ${formatTemperature(daily?.temperature_2m_min?.[0])}`;
            rainNowEl.textContent = `${texts.rain_probability} ${formatPercent(precipChance)}`;
            const windStrength = wind > 28 ? texts.wind_stormy : wind > 14 ? texts.wind_breezy : texts.wind_calm;
            windValueEl.textContent = Number.isFinite(wind)
                ? `${Math.round(wind)}\u00a0${texts.unit_speed}${windDirection ? ` · ${windDirection[0]}` : ""}`
                : "--";
            windHintEl.textContent = !Number.isFinite(wind) ? texts.health_unavailable : windDirection
                ? `${windStrength} · ${texts.wind_from} ${windDirection[1]}`
                : windStrength;
            humValueEl.textContent = Number.isFinite(humidity) ? `${Math.round(humidity)}\u00a0%` : "--";
            humHintEl.textContent =
                !Number.isFinite(humidity) ? texts.health_unavailable : humidity > 70
                    ? texts.humidity_humid
                    : humidity < 40
                        ? texts.humidity_dry
                        : texts.humidity_ok;
            uvValueEl.textContent = Number.isFinite(optionalNumber(uv)) ? Math.round(optionalNumber(uv)) : texts.uv_unknown;
            uvHintEl.textContent =
                optionalNumber(uv) >= 6
                    ? texts.uv_high
                    : optionalNumber(uv) >= 3
                        ? texts.uv_medium
                        : Number.isFinite(optionalNumber(uv))
                            ? texts.uv_low
                            : texts.uv_unknown;
            precipValueEl.textContent = formatPercent(precipChance);
            precipHintEl.textContent =
                !Number.isFinite(optionalNumber(precipChance)) ? texts.health_unavailable : optionalNumber(precipChance) > 50 ? texts.precip_likely : texts.precip_low;
            pressureValueEl.textContent = Number.isFinite(pressure) ? `${Math.round(pressure)}\u00a0${texts.unit_pressure}` : "--";
            pressureHintEl.textContent = Number.isFinite(pressure)
                ? pressure < 1000
                    ? texts.pressure_low
                    : pressure > 1025
                        ? texts.pressure_high
                        : texts.pressure_normal
                : "--";
        };
        // Words for the bands of the European Air Quality Index.
        const airQualityLabel = (aqi) => {
            const texts = getWeatherTexts();
            if (aqi <= 20)
                return texts.air_good;
            if (aqi <= 40)
                return texts.air_fair;
            if (aqi <= 60)
                return texts.air_moderate;
            return aqi <= 80 ? texts.air_poor : texts.air_very_poor;
        };
        const fineDustLabel = (pm25) => {
            const texts = getWeatherTexts();
            return pm25 > 50 ? texts.fine_dust_high : pm25 > 15 ? texts.fine_dust_elevated : texts.fine_dust_low;
        };
        const renderHealthGuidance = (payload) => {
            const texts = getWeatherTexts();
            const air = payload?.airQuality || {};
            const aqi = optionalNumber(air.european_aqi);
            const pm25 = optionalNumber(air.pm2_5);
            const apparent = optionalNumber(payload?.current?.apparent_temperature ?? payload?.current?.temperature_2m);
            const setRisk = (element, level, label) => {
                element.dataset.level = level;
                element.textContent = label;
            };
            if (Number.isFinite(aqi) || Number.isFinite(pm25)) {
                const level = Number.isFinite(aqi)
                    ? aqi > 60
                        ? "high"
                        : aqi > 40
                            ? "elevated"
                            : "low"
                    : pm25 > 50
                        ? "high"
                        : pm25 > 15
                            ? "elevated"
                            : "low";
                const details = [
                    Number.isFinite(aqi) ? `${texts.air_quality}: ${airQualityLabel(aqi)}.` : "",
                    Number.isFinite(pm25) ? `${texts.fine_dust}: ${fineDustLabel(pm25)}.` : "",
                ].filter(Boolean).join(" ");
                setRisk(respiratoryRiskEl, level, level === "high"
                    ? texts.health_high
                    : level === "elevated"
                        ? texts.health_elevated
                        : texts.health_low);
                respiratoryTextEl.textContent = `${details} ${level === "high"
                    ? texts.respiratory_high
                    : level === "elevated"
                        ? texts.respiratory_elevated
                        : texts.respiratory_low}`;
            }
            else {
                setRisk(respiratoryRiskEl, "unavailable", texts.health_unavailable);
                respiratoryTextEl.textContent = texts.respiratory_unavailable;
            }
            const pollenNames = {
                de: { alder_pollen: "Erle", birch_pollen: "Birke", grass_pollen: "Gräser", mugwort_pollen: "Beifuß", ragweed_pollen: "Ambrosia" },
                ru: { alder_pollen: "ольха", birch_pollen: "берёза", grass_pollen: "травы", mugwort_pollen: "полынь", ragweed_pollen: "амброзия" },
                uk: { alder_pollen: "вільха", birch_pollen: "береза", grass_pollen: "трави", mugwort_pollen: "полин", ragweed_pollen: "амброзія" },
            };
            const pollenLabels = pollenNames[getCurrentLang()];
            const pollenValues = Object.entries(pollenLabels)
                .map(([key, label]) => ({ label, value: optionalNumber(air[key]) }))
                .filter((item) => Number.isFinite(item.value));
            const strongestPollen = pollenValues.sort((a, b) => b.value - a.value)[0];
            if (!strongestPollen) {
                setRisk(pollenRiskEl, "unavailable", texts.health_unavailable);
                pollenTextEl.textContent = texts.pollen_unavailable;
            }
            else if (strongestPollen.value <= 0.1) {
                setRisk(pollenRiskEl, "low", texts.health_low);
                pollenTextEl.textContent = texts.pollen_low;
            }
            else {
                setRisk(pollenRiskEl, "elevated", texts.health_elevated);
                pollenTextEl.textContent = `${texts.pollen_in_air}: ${strongestPollen.label}. ${texts.pollen_present}`;
            }
            if (!Number.isFinite(apparent)) {
                setRisk(heartRiskEl, "unavailable", texts.health_unavailable);
                heartTextEl.textContent = texts.heart_unavailable;
            }
            else {
                const isHigh = apparent >= 32 || apparent <= -5;
                const isElevated = apparent >= 27 || apparent <= 5;
                const level = isHigh ? "high" : isElevated ? "elevated" : "low";
                const message = apparent >= 32
                    ? texts.heart_heat_high
                    : apparent >= 27
                        ? texts.heart_heat
                        : apparent <= -5
                            ? texts.heart_cold_high
                            : apparent <= 5
                                ? texts.heart_cold
                                : texts.heart_low;
                setRisk(heartRiskEl, level, level === "high"
                    ? texts.health_high
                    : level === "elevated"
                        ? texts.health_elevated
                        : texts.health_low);
                heartTextEl.textContent = `${texts.feels_like}: ${formatTemperature(apparent)}. ${message}`;
            }
        };
        const getHealthHourlyItems = (payload) => {
            const weather = payload?.hourly || {};
            const air = payload?.airQualityHourly || {};
            if (!Array.isArray(weather.time) || !weather.time.length)
                return [];
            const currentDate = parseApiLocalDateTime(payload?.current?.time, payload?.utcOffsetSeconds);
            const currentTs = currentDate?.getTime() || Date.now();
            const airIndexByTime = new Map((air.time || []).map((time, index) => [time, index]));
            const pollenKeys = [
                "alder_pollen",
                "birch_pollen",
                "grass_pollen",
                "mugwort_pollen",
                "ragweed_pollen",
            ];
            const items = [];
            weather.time.forEach((time, weatherIndex) => {
                if (items.length >= 24)
                    return;
                const date = parseApiLocalDateTime(time, payload?.utcOffsetSeconds);
                if (!date || date.getTime() < currentTs - 60 * 60 * 1000)
                    return;
                const airIndex = airIndexByTime.get(time);
                const pollenValues = pollenKeys
                    .map((key) => optionalNumber(air[key]?.[airIndex]))
                    .filter(Number.isFinite);
                items.push({
                    time,
                    date,
                    hour: Number(time.slice(11, 13)),
                    rain: optionalNumber(weather.precipitation_probability?.[weatherIndex]),
                    apparent: optionalNumber(weather.apparent_temperature?.[weatherIndex] ??
                        weather.temperature_2m?.[weatherIndex]),
                    uv: optionalNumber(weather.uv_index?.[weatherIndex]),
                    aqi: optionalNumber(air.european_aqi?.[airIndex]),
                    pollen: pollenValues.length ? Math.max(...pollenValues) : null,
                });
            });
            return items.map((item) => {
                const rainPenalty = Number.isFinite(item.rain) ? Math.min(item.rain / 100, 1) * 30 : 0;
                const airPenalty = Number.isFinite(item.aqi)
                    ? Math.min(Math.max(item.aqi - 20, 0) / 80, 1) * 30
                    : 0;
                const pollenPenalty = Number.isFinite(item.pollen)
                    ? Math.min(item.pollen / 50, 1) * 25
                    : 0;
                const temperaturePenalty = Number.isFinite(item.apparent)
                    ? Math.min(Math.abs(item.apparent - 20) / 20, 1) * 15
                    : 0;
                const uvPenalty = Number.isFinite(item.uv)
                    ? Math.min(Math.max(item.uv - 3, 0) / 5, 1) * 15
                    : 0;
                const score = rainPenalty + airPenalty + pollenPenalty + temperaturePenalty + uvPenalty;
                const reasons = [
                    { key: "health_reason_rain", penalty: rainPenalty },
                    { key: "health_reason_air", penalty: airPenalty },
                    { key: "health_reason_pollen", penalty: pollenPenalty },
                    { key: item.apparent < 20 ? "health_reason_cold" : "health_reason_heat", penalty: temperaturePenalty },
                    { key: "health_reason_uv", penalty: uvPenalty },
                ]
                    .sort((a, b) => b.penalty - a.penalty)
                    // Always name the main reason, a second one only when it matters too.
                    .filter((reason, index) => index === 0 || (index === 1 && reason.penalty >= 8))
                    .map((reason) => reason.key);
                const complete = [item.rain, item.aqi, item.pollen, item.apparent, item.uv].every(Number.isFinite);
                return {
                    ...item,
                    score,
                    reasons,
                    complete,
                    level: !complete ? "unavailable" : score >= 55 ? "high" : score >= 25 ? "elevated" : "low",
                };
            });
        };
        const renderHealthPlanner = (payload) => {
            const texts = getWeatherTexts();
            const items = getHealthHourlyItems(payload);
            if (!items.length) {
                healthBestValueEl.textContent = texts.health_unavailable;
                healthBestHintEl.textContent = texts.health_timeline_empty;
                healthTimelineEl.textContent = texts.health_timeline_empty;
                return;
            }
            const levelLabel = (level) => level === "unavailable" ? texts.health_unavailable : level === "high"
                ? texts.health_level_high
                : level === "elevated"
                    ? texts.health_level_elevated
                    : texts.health_level_low;
            const timelineItems = items.filter((_, index) => index % 3 === 0).slice(0, 8);
            healthTimelineEl.innerHTML = timelineItems
                .map((item) => `
            <div class="weather-health-hour">
              <div class="weather-health-hour__time">${formatClock(item.date, payload.timezone)}</div>
              <div class="weather-health-hour__level" data-level="${item.level}"><span class="weather-health-hour__label">${texts.health_timeline_load}:</span> ${levelLabel(item.level)}</div>
              ${item.level === "elevated" || item.level === "high" ? `<div class="weather-health-hour__reason">${texts.health_timeline_reason}: ${item.reasons.map((key) => texts[key]).join(", ")}</div>` : ""}
              <div class="weather-health-hour__detail">${texts.air_short}: ${Number.isFinite(item.aqi) ? airQualityLabel(item.aqi) : "--"}</div>
              <div class="weather-health-hour__detail">${texts.health_timeline_pollen}: ${Number.isFinite(item.pollen) ? (item.pollen > 0.1 ? texts.answer_yes : texts.answer_no) : "--"}</div>
            </div>
          `)
                .join("");
            const candidateWindows = items
                .slice(0, -2)
                .map((item, index) => ({
                start: item,
                end: items[index + 2],
                score: (item.score + items[index + 1].score) / 2,
                complete: item.complete && items[index + 1].complete && items[index + 2].complete,
            }))
                .filter((window) => window.complete && window.start.hour >= 6 && window.start.hour <= 20)
                .sort((a, b) => a.score - b.score);
            const best = candidateWindows[0];
            if (!best) {
                healthBestValueEl.textContent = texts.health_unavailable;
                healthBestHintEl.textContent = texts.health_timeline_empty;
                return;
            }
            const dayLabel = new Intl.DateTimeFormat(getCurrentLocale(), {
                weekday: "short",
                timeZone: payload.timezone || undefined,
            }).format(best.start.date);
            healthBestValueEl.textContent =
                `${dayLabel}, ${formatClock(best.start.date, payload.timezone)}–${formatClock(best.end.date, payload.timezone)}`;
            healthBestHintEl.textContent =
                best.score >= 55 ? texts.health_best_caution : texts.health_best_hint;
        };
        const renderForecast = (payload) => {
            const { daily } = payload;
            const texts = getWeatherTexts();
            const target = forecastListEl || forecastEl;
            target.innerHTML = "";
            if (!daily?.time?.length) {
                forecastEl.classList.add("hidden");
                return;
            }
            const days = daily.time.slice(0, 5);
            target.innerHTML = days
                .map((isoDate, idx) => {
                const weather = getWeatherMeta(daily.weather_code?.[idx]);
                const deg = `${formatTemperature(daily.temperature_2m_max?.[idx])} / ${formatTemperature(daily.temperature_2m_min?.[idx])}`;
                const rain = formatPercent(daily.precipitation_probability_max?.[idx]);
                return `
            <div class="weather-forecast-row${idx === 0 ? " weather-forecast-row--today" : ""}">
              <div class="weather-forecast-day">
                <div class="weather-forecast-icon">${weather.icon}</div>
                <div>
                  <div>${formatDayName(isoDate, idx)}</div>
                  <span>${weather.label}</span>
                </div>
              </div>
              <div class="weather-forecast-metrics">
                <div class="weather-forecast-temp">${deg}</div>
                <span>${texts.precip_short}: ${rain}</span>
              </div>
            </div>
          `;
            })
                .join("");
            forecastEl.classList.toggle("hidden", !days.length);
        };
        const renderHourly = (payload) => {
            const texts = getWeatherTexts();
            const { current, hourly, timezone, utcOffsetSeconds } = payload;
            if (!hourly?.time?.length) {
                hourlyBox.classList.add("hidden");
                hourlyStrip.innerHTML = "";
                return;
            }
            const currentDate = parseApiLocalDateTime(current?.time, utcOffsetSeconds);
            const currentTs = currentDate?.getTime() || Date.now();
            const items = [];
            hourly.time.forEach((isoTime, idx) => {
                if (items.length >= 24)
                    return;
                const hourDate = parseApiLocalDateTime(isoTime, utcOffsetSeconds);
                if (!hourDate)
                    return;
                if (hourDate.getTime() < currentTs - 60 * 60 * 1000)
                    return;
                items.push({
                    time: formatClock(hourDate, timezone),
                    temp: formatTemperature(hourly.temperature_2m?.[idx]),
                    prob: formatPercent(hourly.precipitation_probability?.[idx] ?? hourly.precipitation?.[idx]),
                    weather: getWeatherMeta(hourly.weather_code?.[idx]),
                });
            });
            if (!items.length) {
                hourlyBox.classList.add("hidden");
                hourlyStrip.innerHTML = "";
                return;
            }
            hourlyStrip.innerHTML = items
                .map((item) => `
            <div class="weather-hourly-chip">
              <div class="weather-hourly-time">${item.time}</div>
              <div class="weather-hourly-icon">${item.weather.icon}</div>
              <div class="weather-hourly-temp">${item.temp}</div>
              <div class="weather-hourly-rain">${item.prob} ${texts.rain_suffix}</div>
            </div>
          `)
                .join("");
            hourlyBox.classList.remove("hidden");
        };
        const renderPayload = (payload, source, updatedAt) => {
            latestPayload = payload;
            renderCurrent(payload);
            renderHealthGuidance(payload);
            renderHealthPlanner(payload);
            renderInsights(payload);
            renderForecast(payload);
            renderHourly(payload);
            setStatusState(source === "cache" ? "updated_cache" : "updated_live", {
                updatedAt,
                timeZone: payload.timezone,
            });
        };
        const applyStaticTranslations = () => {
            const texts = getWeatherTexts();
            cityInput.placeholder = texts.search_placeholder;
            cityInput.setAttribute("aria-label", texts.search_label);
            if (windLabelEl)
                windLabelEl.textContent = texts.card_wind;
            if (humidityLabelEl)
                humidityLabelEl.textContent = texts.card_humidity;
            if (uvLabelEl)
                uvLabelEl.textContent = texts.card_uv;
            if (precipLabelEl)
                precipLabelEl.textContent = texts.card_precip;
            if (pressureLabelEl)
                pressureLabelEl.textContent = texts.card_pressure;
            if (healthTitleEl)
                healthTitleEl.textContent = texts.health_title;
            if (healthIntroEl)
                healthIntroEl.textContent = texts.health_intro;
            if (respiratoryTitleEl)
                respiratoryTitleEl.textContent = texts.respiratory_title;
            if (pollenTitleEl)
                pollenTitleEl.textContent = texts.pollen_title;
            if (heartTitleEl)
                heartTitleEl.textContent = texts.heart_title;
            if (healthBestTitleEl)
                healthBestTitleEl.textContent = texts.health_best_title;
            if (healthTimelineTitleEl)
                healthTimelineTitleEl.textContent = texts.health_timeline_title;
            if (healthTimelineIntroEl)
                healthTimelineIntroEl.textContent = texts.health_timeline_intro;
            if (healthDisclaimerEl)
                healthDisclaimerEl.textContent = texts.health_disclaimer;
            if (!latestPayload) {
                [respiratoryRiskEl, pollenRiskEl, heartRiskEl].forEach((element) => {
                    delete element.dataset.level;
                    element.textContent = texts.health_loading;
                });
                respiratoryTextEl.textContent = texts.respiratory_checking;
                pollenTextEl.textContent = texts.pollen_checking;
                heartTextEl.textContent = texts.heart_checking;
                healthBestValueEl.textContent = texts.health_best_loading;
                healthBestHintEl.textContent = texts.health_best_checking;
                healthTimelineEl.innerHTML = "";
            }
            if (hourlyTitleEl)
                hourlyTitleEl.textContent = texts.hourly_title;
            if (weatherSummaryLabelEl)
                weatherSummaryLabelEl.textContent = texts.summary_title;
            if (rainWindowLabelEl)
                rainWindowLabelEl.textContent = texts.rain_window_title;
            if (sunTimesLabelEl)
                sunTimesLabelEl.textContent = texts.sun_times_title;
            if (!latestPayload && timeTextEl)
                timeTextEl.textContent = texts.default_not_loaded;
            syncButtonLabels();
            detailsPanel.hidden = false;
            wrap.classList.remove("is-collapsed");
            if (latestPayload) {
                renderPayload(latestPayload, latestStatus.type === "updated_cache" ? "cache" : "live", latestStatus.updatedAt || Date.now());
            }
            else {
                setStatusState(latestStatus.type || "idle", latestStatus);
            }
        };
        const markInitialized = () => {
            if (widgetInitialized)
                return;
            widgetInitialized = true;
            syncButtonLabels();
            forceRefresh = () => triggerSearch(true);
        };
        const fetchJson = async (url, signal) => {
            const response = await fetch(url, {
                signal,
                headers: { Accept: "application/json" },
            });
            if (!response.ok) {
                throw new Error(`API ${response.status}`);
            }
            return response.json();
        };
        const loadCity = async (query, force = false) => {
            const normalizedQuery = normalizeQuery(query);
            if (!normalizedQuery || normalizedQuery.length < 2) {
                setStatusState("idle");
                return;
            }
            setLoading(true);
            if (controller)
                controller.abort();
            const requestController = new AbortController();
            controller = requestController;
            const isCurrent = () => controller === requestController && !requestController.signal.aborted;
            try {
                const cached = !force ? readCache(query) : null;
                if (cached) {
                    renderPayload(cached, "cache", cached.ts);
                    lastLoadedQuery = normalizedQuery;
                    return;
                }
                if (typeof navigator !== "undefined" && navigator.onLine === false) {
                    setStatusState("offline");
                    return;
                }
                setStatusState("searching");
                const lang = getCurrentLang();
                // In Ukrainian "Гамбург" only finds places in the USA.
                const placeQuery = lang === "uk" && normalizedQuery === "гамбург" ? "Гамбурґ" : query;
                const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(placeQuery)}` +
                    `&count=1&language=${lang}&format=json`;
                const geo = await fetchJson(geoUrl, requestController.signal);
                if (!isCurrent())
                    return;
                if (!geo?.results?.length) {
                    setStatusState("no_result");
                    return;
                }
                setStatusState("loading");
                const place = geo.results[0];
                const placeLabel = buildPlaceLabel(place);
                const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
                    "&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl,uv_index" +
                    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset" +
                    "&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,uv_index" +
                    "&past_hours=0&forecast_days=5&timezone=auto";
                const airQualityUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.latitude}&longitude=${place.longitude}` +
                    "&current=european_aqi,pm2_5,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen" +
                    "&hourly=european_aqi,pm2_5,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen" +
                    "&forecast_hours=24&timezone=auto";
                const [data, airQualityData] = await Promise.all([
                    fetchJson(forecastUrl, requestController.signal),
                    fetchJson(airQualityUrl, requestController.signal).catch(() => null),
                ]);
                if (!isCurrent())
                    return;
                const payload = {
                    city: placeLabel,
                    timezone: data.timezone,
                    utcOffsetSeconds: data.utc_offset_seconds || 0,
                    latitude: optionalNumber(place.latitude),
                    longitude: optionalNumber(place.longitude),
                    current: data.current || {},
                    daily: data.daily || {},
                    hourly: data.hourly || {},
                    airQuality: airQualityData?.current || {},
                    airQualityHourly: airQualityData?.hourly || {},
                };
                renderPayload(payload, "live", Date.now());
                writeStorage(LAST_QUERY_KEY, query);
                writeStorage(LAST_CITY_KEY, placeLabel);
                writeCache(query, {
                    ...payload,
                    ts: Date.now(),
                });
                lastLoadedQuery = normalizedQuery;
            }
            catch (err) {
                if (!isCurrent() || err?.name === "AbortError")
                    return;
                console.error(err);
                if (typeof navigator !== "undefined" && navigator.onLine === false) {
                    setStatusState("offline");
                }
                else {
                    setStatusState("error");
                }
            }
            finally {
                if (controller === requestController) {
                    controller = null;
                    setLoading(false);
                }
            }
        };
        const triggerSearch = (force = false) => {
            const query = cityInput.value.trim().replace(/\s+/g, " ");
            const normalizedQuery = normalizeQuery(query);
            if (!normalizedQuery || normalizedQuery.length < 2) {
                setStatusState("idle");
                return;
            }
            if (!force && normalizedQuery === lastLoadedQuery && !loading)
                return;
            loadCity(query, force);
        };
        const loadWeatherWidget = (options = {}) => {
            const { autoSearch = false } = options;
            markInitialized();
            if (autoSearch) {
                triggerSearch();
            }
        };
        const hydrateInitialCache = (query) => {
            const cached = readCache(query);
            if (!cached)
                return false;
            renderPayload(cached, "cache", cached.ts || Date.now());
            lastLoadedQuery = normalizeQuery(query);
            if (cached.city) {
                cityNameEl.textContent = cached.city;
                writeStorage(LAST_CITY_KEY, cached.city);
            }
            return true;
        };
        FORMER_HISTORY_KEYS.forEach(removeStorage);
        const initialQuery = readStorage(LAST_QUERY_KEY) || readStorage(LAST_CITY_KEY) || getWeatherTexts().default_city;
        const initialCityLabel = readStorage(LAST_CITY_KEY) || initialQuery;
        cityInput.value = initialQuery;
        cityNameEl.textContent = initialCityLabel;
        detailsPanel.hidden = false;
        wrap.classList.remove("is-collapsed");
        syncButtonLabels();
        applyStaticTranslations();
        if (!hydrateInitialCache(initialQuery)) {
            setStatusState("idle");
        }
        cityInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                clearTimeout(typingTimer);
                triggerSearch(true);
                return;
            }
            clearTimeout(typingTimer);
        });
        cityInput.addEventListener("input", () => {
            clearTimeout(typingTimer);
            typingTimer = setTimeout(() => {
                if (!widgetInitialized)
                    return;
                triggerSearch();
            }, 600);
        });
        searchForm.addEventListener("submit", (event) => {
            event.preventDefault();
            markInitialized();
            triggerSearch(true);
        });
        if (loadBtn) {
            loadBtn.addEventListener("click", () => {
                if (!widgetInitialized) {
                    markInitialized();
                    triggerSearch(true);
                    return;
                }
                if (forceRefresh)
                    forceRefresh();
            });
        }
        addEventListener("preferred_lang_changed", () => {
            applyStaticTranslations();
        });
        if (autoSearchOnInit || !loadBtn) {
            loadWeatherWidget({ autoSearch: true });
        }
    };
    const initAllWeatherWidgets = () => {
        document.querySelectorAll(".weather-widget").forEach((widget) => {
            initWeatherWidget(widget);
        });
    };
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initAllWeatherWidgets, { once: true });
    }
    else {
        initAllWeatherWidgets();
    }
})();
