<div align="center">

<a href="https://bivrest-tracker.vercel.app">
  <img src="public/crown/og-cover.png" alt="Crona — Личный атлас продуктивности" width="680" />
</a>

# Crona

**Личный атлас привычек, навыков, комплексных планов, гибкого расписания и ИИ-советника — в вебе, PWA и нативном Android.**

[![Live Web App](https://img.shields.io/badge/Live%20App-bivrest--tracker.vercel.app-0F172A?style=for-the-badge&logo=vercel&logoColor=white)](https://bivrest-tracker.vercel.app)
[![Android APK](https://img.shields.io/badge/Android%20APK-Скачать%20тестовую%20сборку-3DDC84?style=for-the-badge&logo=android&logoColor=000F1C)](https://github.com/Never2903/bivrest-tracker/releases/tag/android-latest)
[![React 18](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=000F1C)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Capacitor 6](https://img.shields.io/badge/Capacitor-6-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20RLS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=000F1C)](https://supabase.com/)

<p>
  <a href="#-почему-crona">Почему Crona</a> •
  <a href="#-возможности-атласа">Возможности</a> •
  <a href="#-источник-мимира-ии-помощник">ИИ Мимир</a> •
  <a href="#-android-приложение-apk">Android APK</a> •
  <a href="#-архитектура-и-стек">Архитектура</a> •
  <a href="#-быстрый-старт">Быстрый старт</a> •
  <a href="#-облако-и-supabase">Supabase</a> •
  <a href="#-деплой-на-vercel">Vercel</a>
</p>

</div>

---

## ✨ Почему Crona

- **Единый контур развития, а не разрозненные списки:** задачи из расписания, атомные привычки, комплексные многонедельные планы и дерево навыков связаны общей системой XP и баланса сфер жизни.
- **Offline-first без принудительной регистрации:** всё работает мгновенно в `localStorage` на устройстве; при подключении облака данные синхронизируются между телефоном и ПК с проверкой ревизий и разрешением конфликтов.
- **Мифологическая метафора без визуального шума:** скандинавский атлас (*Иггдрасиль*, *Биврёст*, *Гьяллархорн*, *Оковы Фенрира*, *Кузница Нидавеллира*, *Источник Мимира*) делает ежедневную рутину выразительной, сохраняя строгую функциональность и высокую читаемость.
- **ИИ-советник с 7 провайдерами и защитой ключей:** поддерживает серверные квоты по allowlist, личные зашифрованные ключи BYOK (`AES-256-GCM`) и локальную сессию ChatGPT.
- **Веб, PWA и нативный Android в одной кодовой базе:** единый интерфейс адаптируется под десктоп и телефон, умеет работать как PWA и собирается в Android APK через GitHub Actions с нативными уведомлениями.

---

## 🧭 Возможности атласа

| Раздел | Ключевая метафора | Зачем нужен |
| :--- | :--- | :--- |
| **Сегодня** | Командный центр и **Биврёст** | Большая тройка приоритетов, Нить дня, баланс времени по сферам, мягкий возврат **Фимбульвинтер**, вечернее **Закрытие дня** (*Хугин и Мунин*) |
| **Привычки** | **Гьяллархорн** и **Оковы Фенрира** | Созидательные привычки (правило 2 минут + таймер) и трекер отказа от вредных привычек (вехи *Глейпнира*, дыхание 4-4-4 *Чаши Сигюн*) |
| **Навыки** | Древо **Иггдрасиль** | Интерактивная карта 9 миров с ветвями, зависимостями, историей XP, архивом и библиотекой навыков |
| **Кузница** | Горн **Нидавеллира** | Многонедельные комплексные планы с этапами, учебными материалами, плейбуками и двусторонней синхронизацией с Планом дня |
| **План** | Гибкое расписание и **Фокус** | Временные слоты с автоматическим каскадным сдвигом, «На потом», ритмы Помодоро / Глубокий блок / Ультрадианный и протоколы отдыха (**NSDR**) |
| **Итоги** | Летопись и **Нить Норн** | 12-недельная тепловая карта активности, аналитика часов по сферам, топ-3 навыка и недельная рефлексия |

<details>
<summary><strong>Подробнее о каждой механике внутри разделов</strong></summary>

### 🌅 Сегодня и Bivrest Tracker
- **Большая тройка:** фокус максимум на трёх главных задачах дня без перегруза списка.
- **Bivrest Tracker:** сравнение плановых часов, факта по таймеру и недельной цели по каждой сфере жизни (*Неделя* / *Месяц*), с кликом по столбцу для быстрого добавления сессии или корректировки цели.
- **Фимбульвинтер:** бережный режим возврата после паузы в 3+ дня без чувства вины и сбитой мотивации.
- **Закрытие дня:** подведение итогов вечера, перенос незавершённых дел на завтра или в бэклог и фиксация первого шага на утро.

### 🌱 Гьяллархорн, Оковы Фенрира и самочувствие
- **Гьяллархорн (созидательные привычки):** до 3 активных привычек в фокусе с петлёй *«сигнал → действие → награда»*, версией на 2 минуты, встроенным таймером, прогрессом «Созвездие недели» и начислением XP привязанному навыку.
- **Оковы Фенрира (отказ от вредных привычек):** счётчик чистой серии, 6 вех *Глейпнира* (`1 / 3 / 7 / 14 / 30 / 90` дней), учёт сэкономленного времени и денег, кнопка тяги с дыхательным таймером `4-4-4` в *Чаше Сигюн* и журнал триггеров «Уловки Локи».
- **Дневник самочувствия:** ежедневные чек-ины энергии, фокуса и стресса по шкале `1–10`.

### 🌳 Дерево Иггдрасиль
- Создание собственных навыков и привязка их к ветвям 9 миров (или ведение в отдельном списке «Мои навыки»).
- Цепочки зависимостей между узлами, архивирование и восстановление с сохранением накопленного XP и лога практик.

### 🔨 Кузница Нидавеллира (Комплексные планы)
- **Галерея пресетов и конструктор с нуля:** готовые маршруты (включая 4-недельный **B2B Full-Stack и выход на фриланс**, подготовку к экзаменам, беговой план на 10 км и др.) или собственные планы с произвольными этапами и нагрузкой будней/выходных.
- **Учебные ресурсы и плейбуки:** отдельные вкладки для базы материалов и готовых скриптов/протоколов с привязкой к шагам плана.
- **Синхронизация с расписанием без двойного XP:** шаги отправляются в нужный день и время Плана дня в 1 клик, а завершение слота автоматически отмечает шаг в Кузнице (и наоборот) с точным пересчётом опыта.

### ⏱ План дня и протоколы восстановления
- **Гибкий каскадный сдвиг:** при переносе задачи или изменении её длительности пересекающиеся незавершённые блоки автоматически сдвигаются вперёд, аккуратно обтекая уже выполненные задачи и отправляя переполнение за `24:00` в гибкий список дня.
- **Таймер фокуса:** ритмы *По задаче*, *Помодоро 25/5*, *Глубокий блок 50/10*, *Ультрадианный 90/20* с сохранением прогресса при переходе между экранами.
- **Протоколы отдыха:** встроенные таймеры для *NSDR*, *физиологического вздоха*, *взгляда вдаль*, *разминки*, *тишины* и *Power Nap*.

### 🎨 Кастомизация, поиск и надёжность
- **Настройка нижней панели (`Настройки → Кастомизация`):** выбор отображаемых вкладок (от `1` до `6` вкладок, быстрые пресеты *Все (6)*, *Основные (4)*, *Минимум (3)* и живой предпросмотр панели) + 3 авторские темы (*Звёздная ночь*, *Северный пергамент*, *Полярное сияние*) и системный режим.
- **Быстрая навигация:** палитра команд (`Ctrl K` / `Cmd K`) с запуском фокуса и переходом к скрытым вкладкам, горячие клавиши `1–6`, интерактивный тур **«Кодекс Crona»**.
- **Защита данных:** `ErrorBoundary` с экстренной выгрузкой JSON-бэкапа прямо с экрана ошибки.

</details>

---

## 🤖 Источник Мимира (ИИ-помощник)

Советник вызывается из шапки сайта или прямо из карточки любого навыка. Пользователь сам выбирает, какие блоки атласа передать в контекст (текущий экран, структуру Иггдрасиля, задачи, привычки/Оковы, самочувствие или сводку конкретного навыка).

| Провайдер | Где работает | Формат ключей и модели по умолчанию |
| :--- | :--- | :--- |
| **Gemini API** | Веб + Android | Ключи `AQ.…` / `AIza…`, по умолчанию `gemini-2.5-flash` (с авто-подбором доступной модели при `404` и фолбэками при перегрузке) |
| **OpenRouter** | Веб + Android | Ключи `sk-or-…`, по умолчанию `openrouter/auto`, очистка `<think>`-блоков и retry параметров reasoning |
| **NVIDIA NIM** | Веб + Android | API-ключ + HTTPS Base URL (`https://integrate.api.nvidia.com/v1`), по умолчанию `meta/llama-3.3-70b-instruct` |
| **SYNTX.AI** | Веб + Android | OpenAI-совместимый шлюз (`https://api.syntx.ai/v1`), по умолчанию `gpt-4o-mini` |
| **OpenAI API** | Веб + Android | Проектные ключи `sk-…`, по умолчанию `gpt-6-luna` |
| **Свой API** | Веб + Android | Пресеты для DeepSeek, Groq, Mistral, xAI Grok, Together AI или любой HTTPS endpoint `/chat/completions` с SSRF-защитой |
| **План ChatGPT** | Локальный сервер | OAuth-авторизация аккаунта OpenAI без отдельного API-ключа |

### Модель безопасности ИИ
- Доступ к serverless-функции `/api/assistant` разрешён только пользователям с валидным JWT-токеном Supabase (`Bearer`) с проверкой origin (`same-origin` на вебе и явный allowlist Capacitor WebView для Android APK).
- Серверные ключи выдаются только пользователям из `CROWN_AI_ALLOWED_EMAILS` / `CROWN_AI_ALLOWED_USERS` с атомарным дневным лимитом через PostgreSQL RPC (`consume_crown_ai_quota`).
- Личные ключи пользователей (**BYOK**) шифруются на сервере алгоритмом **AES-256-GCM** (`CROWN_SESSION_SECRET`), привязываются к `user_id` на 8 часов и передаются через `HttpOnly; SameSite=Strict; Secure` cookie (в браузере) или зашифрованный заголовок `X-Crown-Byok` (в Android APK).

---

## 📱 Android-приложение (APK)

Crona упакована в нативное Android-приложение на базе **Capacitor 6** с автоматической сборкой в GitHub Actions.

- **Скачать актуальную сборку:** [Releases → `crona-android-test.apk`](https://github.com/Never2903/bivrest-tracker/releases/tag/android-latest)
- **Локальные уведомления (`@capacitor/local-notifications`):**
  - уведомления о завершении таймеров фокуса, перерывов, NSDR и привычек (включая фоновый режим);
  - напоминания о запланированных задачах Плана дня на 7 дней вперёд с выбором заблаговременности;
  - ежедневная утренняя мотивация на 14 дней вперёд с настройкой времени и стиля сообщений (*деловой* / *поддерживающий*).
- **Вход через сайт в 1 клик:**
  - кнопка **«Войти через сайт»** в `Настройки → Синхронизация` открывает `https://bivrest-tracker.vercel.app/?app_auth=1&state=...` в Chrome Custom Tabs (`@capacitor/browser`) и возвращает активную сессию обратно в APK по deep-link `app.krona.atlas://auth#...`;
  - приложение автоматически подтягивает публичный конфиг Supabase с [`/api/config`](api/config.js) — вводить ключи при сборке APK не требуется.

---

## 🏗 Архитектура и стек

```mermaid
flowchart LR
  Web["Веб / PWA (React + Zustand)"] -->|"Same-origin Cookie + JWT"| VercelAPI["Vercel Serverless (/api/assistant, /api/config)"]
  APK["Android APK (Capacitor 6)"] -->|"HTTPS + CORS + X-Crown-Byok"| VercelAPI
  APK -->|"Chrome Custom Tabs + app.krona.atlas://auth"| Web
  Web -->|"Offline-first Sync + RLS"| Supabase["Supabase (Auth + PostgreSQL + Revisions)"]
  APK -->|"Offline-first Sync + RLS"| Supabase
  APK -->|"LocalNotifications API"| AndroidOS["Android Таймеры / План дня / Утро"]
  VercelAPI -->|"Allowlist / BYOK"| LLM["Gemini / OpenRouter / NVIDIA / OpenAI / Custom"]
```

<details>
<summary><strong>Технологический стек и структура репозитория</strong></summary>

- **Frontend:** React 18, TypeScript 5.6, Vite 5, Tailwind CSS 3, Framer Motion 11 (`LazyMotion`), Zustand 5, Lucide React
- **Backend / Serverless:** Node.js ESM (`api/`, `server/`), `jose` (`EncryptJWT` / `jwtDecrypt` A256GCM)
- **Database & Auth:** Supabase Auth (PKCE, `PASSWORD_RECOVERY`), PostgreSQL + RLS + триггер истории ревизий
- **Mobile:** Capacitor 6 (`@capacitor/android`, `@capacitor/app`, `@capacitor/browser`, `@capacitor/local-notifications`, `@capacitor/status-bar`), Gradle + Android SDK 34

```text
├── .github/workflows/android-apk.yml   # Автосборка crona-android-test.apk и публикация в Releases
├── android/                            # Нативный проект Android (иконки, splash-экраны, manifest, deep-links)
├── api/                                # Vercel Serverless Functions (/api/config, /api/assistant, /api/assistant/key)
├── public/                             # PWA manifest, Service Worker (crona-pwa-v3), иконки и графика атласа
├── server/                             # Чистые Node ESM обработчики, тесты и локальный мост ChatGPT
├── src/
│   ├── components/
│   │   ├── dashboard/                  # «Сегодня», Bivrest Tracker, Фимбульвинтер, Закрытие дня
│   │   ├── forge/                      # Кузница Нидавеллира (пресеты, этапы, ресурсы, плейбуки, слоты)
│   │   ├── habits/                     # Гьяллархорн, Оковы Фенрира и графики энергии
│   │   ├── layout/                     # Шапка, Кастомизация, Облако, Уведомления, Мимир, Кодекс, Палитра
│   │   ├── review/                     # Итоги недели, Летопись и Нить Норн
│   │   ├── skills/                     # Дерево Иггдрасиль и редактор навыков
│   │   └── timeline/                   # План дня, каскадный перенос и Фокус-таймер
│   ├── data/                           # Шаблоны Иггдрасиля, Нидавеллира, демо-данные, контекст Мимира
│   ├── store/                          # Zustand store и нормализация/миграция снимков (DATA_VERSION = 9)
│   ├── sync/                           # Облачная синхронизация, conflict resolution и Web Auth handoff
│   └── utils/                          # Календарь, расписание уведомлений, каскадный планировщик, PWA
└── supabase/migrations/                # 3 SQL-миграции: схема, 15 ревизий + квоты ИИ, лимит снимка 2 МБ
```

</details>

---

## 🚀 Быстрый старт

### Требования
- **Node.js `22+`** и `npm`
- **JDK 17+** и **Android SDK 34** *(только если собираете APK локально; облачная сборка уже настроена в GitHub Actions)*

### Установка и запуск локально

```sh
git clone https://github.com/Never2903/bivrest-tracker.git
cd bivrest-tracker
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Откройте `http://127.0.0.1:5173/`. По умолчанию приложение работает автономно в браузере без ключей и бэкенда.

### Полезные команды

| Команда | Назначение |
| :--- | :--- |
| `npm run dev` | Запуск dev-сервера Vite с HMR |
| `npm run build` | Проверка типов (`tsc -b`) и продакшен-сборка в `dist/` |
| `npm run typecheck` | Строгая проверка TypeScript (`tsconfig.json` и `tsconfig.node.json`) |
| `npm run lint` | ESLint (`--max-warnings 0`) |
| `node --test server/*.test.mjs` | Полный набор модульных тестов (синхронизация, расписание, уведомления, ИИ-сервер, deep-link) |
| `npm run cap:sync` | Сборка веба и синхронизация ресурсов/плагинов в `android/` |

---

## ☁️ Облако и Supabase

Crona хранит задачи, привычки, историю XP, Иггдрасиль, планы Нидавеллира, настройки вкладок и итоги в едином пространстве Supabase. После первой загрузки все правки работают оффлайн и автоматически синхронизируются каждые ~15 секунд и при возврате во вкладку.

### Пошаговая настройка

1. Создайте проект на [Supabase](https://supabase.com/pricing).
2. В **SQL Editor** последовательно выполните **все три миграции**:
   - [`20261121000100_crown_workspaces.sql`](supabase/migrations/20261121000100_crown_workspaces.sql) — таблица `crown_workspaces` и политики RLS;
   - [`20261121000200_crown_revisions_and_ai.sql`](supabase/migrations/20261121000200_crown_revisions_and_ai.sql) — история последних 15 ревизий + RPC дневных квот ИИ;
   - [`20261130000100_workspace_snapshot_size_limit.sql`](supabase/migrations/20261130000100_workspace_snapshot_size_limit.sql) — защита от переполнения снимков (лимит 2 МБ).
3. Для открытой регистрации без лимита в 2 письма/час подключите **Custom SMTP** (*Authentication → SMTP Settings*, например **Resend** или **Brevo**) и включите **Cloudflare Turnstile** (*Authentication → Bot and Abuse Protection*) для защиты от ботов.
4. Скопируйте **Project URL** и **Publishable key** (`sb_publishable_…`), а при включении Turnstile — ещё и **Site Key**, в `.env.local` (или переменные Vercel):

```dotenv
VITE_SUPABASE_URL=https://ВАШ-ПРОЕКТ.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_TURNSTILE_SITE_KEY=0x4AAAAAAA... # опционально, если включён Turnstile
```

5. Войдите в **Настройки → Синхронизация** на первом устройстве и выберите **Перенести записи**; затем войдите на остальных устройствах (или нажмите **«Войти через сайт»** в Android APK).

<details>
<summary><strong>Восстановление из истории ревизий (последние 15 снимков в PostgreSQL)</strong></summary>

При каждом обновлении пространства триггер в PostgreSQL автоматически сохраняет предыдущую версию в таблицу `public.crown_workspace_revisions`:

```sql
select id, revision, saved_at
from public.crown_workspace_revisions
where user_id = '<USER_UUID>'
order by saved_at desc;

-- Восстановление выбранной ревизии:
update public.crown_workspaces w
set revision = r.revision, snapshot = r.snapshot
from public.crown_workspace_revisions r
where w.user_id = '<USER_UUID>' and r.id = <REVISION_ROW_ID> and r.user_id = w.user_id;
```

</details>

---

## 🌐 Деплой на Vercel

Подробный пошаговый чеклист деплоя вынесен в [`DEPLOY.md`](DEPLOY.md). Шаблон всех переменных окружения находится в [`.env.example`](.env.example).

| Переменная | Область | Описание |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Клиент + API | HTTPS-адрес вашего проекта Supabase *(отдаётся и в `/api/config`)* |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Клиент + API | Публичный ключ `sb_publishable_…` *(отдаётся и в `/api/config`)* |
| `VITE_TURNSTILE_SITE_KEY` | Клиент + API | Публичный Site Key Cloudflare Turnstile для защиты форм входа/регистрации/сброса пароля |
| `VITE_APP_PUBLIC_URL` | Клиент + API | Публичный домен приложения (`https://bivrest-tracker.vercel.app`) для email-редиректов и Android handoff |
| `VITE_API_BASE_URL` | Клиент (опц.) | Базовый URL для `/api/assistant` *(для APK по умолчанию берётся `VITE_APP_PUBLIC_URL`)* |
| `CROWN_SESSION_SECRET` | Только сервер | 64-символьный hex-секрет для шифрования личных ключей BYOK (`AES-256-GCM`) |
| `CROWN_AI_ALLOWED_EMAILS` / `CROWN_AI_ALLOWED_USERS` | Только сервер | Allowlist email или UUID пользователей, которым доступны серверные ключи ИИ |
| `CROWN_AI_DAILY_LIMIT` | Только сервер | Суточный лимит запросов по UTC на пользователя к серверным ключам (по умолчанию `40`, `0` отключает) |
| `CROWN_*_API_KEY` / `CROWN_*_MODEL` / `CROWN_*_BASE_URL` | Только сервер | Серверные ключи и настройки моделей для `OPENAI`, `GEMINI`, `OPENROUTER`, `NVIDIA`, `SYNTX`, `CUSTOM` |

Конфигурация [`vercel.json`](vercel.json) задаёт таймауты для `/api/assistant/*`, жёсткий `Content-Security-Policy`, заголовки безопасности (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`) и долгосрочное кэширование статических ассетов.
