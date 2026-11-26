# Проверка интерфейса «Крона»

## Новый навык и Гунгнир

- [P2, исправлено] В первом варианте браузер ограничивал ширину окна на телефоне, а большие интервалы скрывали раздел «Значок и условие открытия» до прокрутки. Уточнены ширина рамки и отступы между полями. При ширине 320 px заголовок помещается на одной строке, поля прокручиваются внутри окна, кнопки закреплены внизу. [Первый вариант](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gungnir-editor/candidate-mobile.jpg) · [Форма на 320 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gungnir-editor/expanded-320.jpg).
- [P3] Гравировка в приложении имеет небольшие отличия от рисунка на референсе. Тёплый заголовок с засечками, читаемый гротеск для полей, золотые фаски, двойная рамка и оттенки тёмного стекла повторяют иерархию и палитру макета. На примере в сравнении введены название и описание. В пустой форме эти строки служат подсказками.

Сверено открытое окно с фокусом в поле названия и свёрнутыми дополнительными параметрами. Исходник 852 × 1846 px приведён к 426 × 923 px. Снимок 426 × 922 px снят при размере окна 426 × 923 CSS px и плотности 1. [Исходник](C:/Users/Never/AppData/Local/Temp/codex-clipboard-49a2e186-a73a-4f01-b18f-1874e9064d7f.png) · [Снимок приложения](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gungnir-editor/final-mobile.jpg) · [Сравнение целиком](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gungnir-editor/reference-and-app.jpg) · [Заголовок, орнамент и Гунгнир крупным планом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gungnir-editor/gungnir-detail.jpg).

- [x] Шесть размеров окна от 320 × 600 до 1536 × 1024. Рамка помещается по ширине, кнопки остаются доступными на коротких экранах. [Планшет](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gungnir-editor/final-tablet.jpg) · [Ноутбук](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gungnir-editor/final-laptop.jpg).
- [x] Прилёт и уход Гунгнира, раскрытие дополнительных полей, закрытие через крестик, «Отмена» и Escape.
- [x] Проверка обязательного названия, создание в ветви и отдельно в библиотеке, сохранение сферы, длительности, описания, значка и условия открытия после перезагрузки.
- [x] Консоль браузера без ошибок и предупреждений. Проверка типов, линтер и сборка прошли.

Орнаменты созданы встроенной генерацией по фрагментам референса и сохранены в WebP с прозрачностью. [Гунгнир](C:/myapp/public/crown/gungnir-divider.webp) · [Медальон](C:/myapp/public/crown/gungnir-sigil.webp) · [Верхний орнамент](C:/myapp/public/crown/gungnir-crest.webp).

<details>
<summary>Промпты иллюстраций</summary>

**Гунгнир**

```text
Recreate the ceremonial spear in the supplied crop as a single isolated raster divider for the Gungnir modal. Match the crop’s proportions and silhouette. Center the complete spear on a wide transparent canvas, perfectly level and flat in side view, pointing right, with clear space past both tips. The visible spear should be about 23 times as long as it is tall. Keep its long shaft only about 1% of that length in thickness, with two close, continuous hairline rails in warm gold and bronze. Give it a finely tapered left butt, one small interlaced diamond knot at the midpoint, and a delicately banded socket immediately behind the head. The head takes up about one ninth of the length and has sharply angled shoulders, crisp champagne-gold facets, a deeper bronze lower bevel, and a fine rightmost point. Use crisp contours and clean antialiased alpha. Everything outside the silhouette and in the knot openings is fully transparent. Exclude UI, frames, scenery, type, detached decorations, cast shadows, motion streaks, halos, and printed checkerboards.
```

**Медальон**

```text
Re-render the supplied crop as one high-fidelity raster Gungnir sigil for a Gothic Norse skill-creation header. Use the crop as the visual reference for the spear, the double ring, and the dark navy and antique gold palette. Show the medallion face-on and centered in a square.

Center a small, straight, upright ceremonial gold spearhead on the vertical axis. Give it a narrow, symmetrical leaf-shaped blade with a sharp tip, a crisp central ridge, two broad gold facets, and a short straight handle with one compact gold collar. Keep the silhouette clean and the polished bevels realistic. Frame it with exactly two slim, evenly separated, near-perfect concentric antique-gold rings with restrained engraved detail. Show both full rings and leave a little breathing room between the spear tip, the end of the handle, and the inner ring. The inset is glass-flat, dark ink blue, and quiet behind the gold. Keep the separation between the blade facets and between the two rings readable at 43 × 46 CSS pixels.

Leave a small clear margin around the complete medallion. Outside the outer ring, use true alpha all the way to every canvas edge. No backdrop, canvas gradient, halo, cast shadow, sparks, lettering, runes, title, other objects, or surrounding UI.
```

**Верхний орнамент**

```text
Use the attached crop as the shape, scale, and material reference for one isolated raster heraldic trim ornament. Recreate only the central Mjolnir crest and the braided gold wings as one front-facing, axially symmetric cutout. Preserve the reference silhouette: a short square cap at the top, a narrow upright neck, and a flared hammer head ending in a small centered downward point. Give the hammer a fine antique-gold outline and shallow ornamental copper scroll engraving. From each shoulder, extend a mirrored double weave of two slender gold ribbons with clean over-under crossings and open gaps. Let the wings arc very slightly down and out and taper to fine free tips. Keep the wing profile low and the hammer tall, with the hammer head about one sixth of the overall width and the visible ornament about 5:1 from tip to tip versus its full height. Use muted antique gold and warm copper with a delicate champagne glint along the raised edges. Render the whole ornament with crisp antialiased edges and genuine alpha transparency everywhere around it and through every open gap in the braids. Exclude both long dialog border rails from the crop, all lettering, dark glass or star-field background, flare, cast shadow, backing plate, and any other object.
```

</details>

final result: passed

## Личная библиотека и шкала XP

Сравнили открытую карточку «Холодный аутрич» в референсе и приложении. Референс 852 × 1846 px приведён к 416 × 901 px. Снимок приложения 416 × 1064 px снят при окне 426 × 1090 CSS px и плотности 1. В сравнении использована область библиотеки ниже общей шапки. Название навыка, уровни и даты взяты из текущих данных. Высота обелисков соответствует начислениям за день. [Референс и приложение](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/skill-library/reference-and-app.jpg) · [Карточка крупным планом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/skill-library/expanded-card-comparison.jpg).

- P2. На первой сборке при ширине 426 px обрезался фильтр «Спорт и Энергия». Уменьшены промежутки и размеры плашек. Три фильтра из референса помещаются в ряд, остальные доступны прокруткой. На 320 px кнопка создания переносится на свою строку. [Первое сравнение](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/skill-library/candidate-compare.jpg) · [Телефон 320 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/skill-library/final-320.jpg) · [Планшет](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/skill-library/final-tablet.jpg) · [Компьютер](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/skill-library/final-desktop.jpg).
- Проверены переход из Иггдрасиля и обратно, раскрытие и сворачивание карточки, поиск, редактор, статистика и выбор из десяти оформлений XP. Шесть размеров окна от 320 × 720 до 1536 × 1024 проверены в браузере. На всех размерах карточка помещается по ширине.
- На тестовых данных шкала выросла с 71% до 74% при начислении 25 XP. При повышении с девятого до десятого уровня заполнение достигло 100%, затем показало 15 из 1000 XP. После перезагрузки уровень и остаток XP сохранились. Сборка, проверка типов и линтер прошли. [Начисление XP](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/skill-library/xp-gain.jpg).

Гравировка Иггдрасиля, золотой уголок и каменный обелиск созданы встроенной генерацией по приложенному референсу. В приложении используются версии WebP с прозрачностью. [Гравировка](C:/myapp/public/crown/library-yggdrasil.webp) · [Уголок](C:/myapp/public/crown/library-corner.webp) · [Обелиск](C:/myapp/public/crown/library-obelisk.webp).

<details>
<summary>Промпты иллюстраций</summary>

**Иггдрасиль**

```text
Recreate the bronze Yggdrasil tree in the supplied crop as a single isolated raster accent for a skill library header. Use the crop as a reference for the tree’s silhouette, linework, and muted bronze palette. Exclude every part of the surrounding interface.

Draw a mature, natural tree with a gently twisting trunk articulated by a few narrow flowing contours. Let it fork into a low, broad crown of irregular arching branches with many delicate, tapered bare twigs. Spread shallow, slender exposed roots left and right. Keep the canopy airy, the trunk and root flare readable, and the branching organic and slightly asymmetric. Render it as a fine antique-bronze engraving, with clean warm bronze strokes, subtle parallel etching along the trunk, and restrained lighter bronze edge highlights. Keep the line weights legible against deep navy at about 145 × 80 CSS pixels.

Center the complete tree in a landscape composition around 3:2, leaving a small clear margin on all sides. Keep every branch tip and root inside the frame. Output genuine alpha transparency around the silhouette and in the open spaces between the branches and roots. No foliage, globe, disc, scenery, ground plane, border, text, halo, glow, drop shadow, or background of any kind.
```

**Золотой уголок**

```text
Create one production raster cutout for the top-left corner of an expanded skill card. Use only the thin gold rim and braided metal in the upper-left of the attached reference crop as visual direction for an original Norse interlace ornament.

Compose a flat, face-on top-left bracket shaped like ┌. Two fine polished gold rails extend horizontally to the right along the top and vertically down along the left. Bring them together around a softly rounded outer corner in a compact, legible over-under knot. Concentrate the weave against the bend and let the two arms run straight and quiet beyond it, tapering the metal to fine points at both ends. Frame the silhouette in an approximately 4:3 landscape footprint with all tips visible. Leave the lower-right 65% completely transparent for text. The ornament should read clearly when reduced to about 320 × 240 pixels and still work when mirrored.

Render thin, realistically embossed and delicately engraved copper linework with an antique-gold finish, soft champagne highlights on polished edges, and restrained brown patina in the recesses. Keep the relief shallow and the highlights understated. Provide genuine alpha transparency around the metal and through every open gap in the braid. Show only this one corner ornament. Exclude a plate, backing, background, cast shadow, glow, lettering, runes, other ornaments, and UI.
```

**Обелиск**

```text
Turn the single column in the reference crop into a finished raster sprite for a live seven-day XP chart. Match the pictured silhouette and proportions: the stone rectangle is about two shaft widths tall, and the very shallow gold pyramid at its top adds only about one fifth of a shaft width in height. Use the bottom of the crop as the bottom of the obelisk. Render the entire sprite centered on a square transparent canvas with space on all sides.

Use a straight-on orthographic view with a broad front face and a narrow dark right bevel. Keep both sides exactly vertical and parallel, both shoulders level, and the bottom edge flat and horizontal. Center the apex. The cap meets the shaft flush across its full width. Give the cap two softly glowing pale-gold facets and a bright ridge, with all light contained inside its edges. Use slate-blue basalt with subtle coarse-grained stone texture and dark, carved steel-blue diagonal seams like those in the crop. Keep the seams clear at small chart sizes.

Use genuine transparent alpha outside the crisp silhouette. Omit scenery, UI, text, numbers, ground, shadows, halos, plinths, supports, and every other object.
```

</details>

final result: passed

## Иггдрасиль на телефонах, планшетах и ноутбуках

- P1. При увеличении компактной карты световые дуги заканчивались перед кольцами миров. Теперь штрих растёт по всей длине дуги, а её концы привязаны к освещённым краям медальонов. Исходный снимок 594 × 948 px и результат приведены к 465 × 742 px. Контрольные снимки до и после сделаны при 475 × 758 CSS px и имеют одинаковый размер 465 × 742 px. [Снимок пользователя и результат](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/compare-reference.jpg) · [Контрольное сравнение](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/compare-report.jpg) · [Соединение с Асгардом крупно](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/compare-asgard-connection.jpg).
- P2. На 1366 × 768 часть Иггдрасиля и кнопки масштаба уходили ниже окна. Карта теперь учитывает свободную высоту. В портретной компоновке заголовок вынесен над звёздами, а на широком альбомном экране миры разворачиваются по горизонтали. Размер подписей и счётчиков следует за размером карты. [Ноутбук до и после](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/compare-laptop.jpg) · [Портретный планшет](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/compare-tablet.jpg) · [Альбомный планшет](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/compare-tablet-landscape.jpg) · [Телефон 320 × 568](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/after-mobile-568.jpg).

В браузере проверены 18 размеров окна от 320 × 568 до 2560 × 1440, рост трёх дуг при входе, масштаб 145% и возврат к 100%, переход во все миры и раскрытие ветвей. При чистой загрузке консоль без ошибок. Проверка типов, линтер и сборка прошли. [Карта при 145%](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/yggdrasil-responsive/after-zoomed.jpg).

final result: passed

## Гьяллархорн на компьютерах и планшетах

Раньше положение линий было привязано к размеру сцены. При повороте планшета раструб смещался, и свет попадал на металл снаружи. Теперь «Сигнал», «Действие» и «Награда» сходятся внутри раструба, а изгибы огибают подписи. На портретном планшете сцена занимает отдельную строку. На низком ноутбуке кнопки таймера помещаются в окне, а в мастере прокручиваются поля с закреплёнными кнопками. На телефоне сохранена исходная компоновка.

| Размер окна, CSS px | До и после |
| --- | --- |
| 1920 × 1080 | [Компьютер](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-responsive/compare-desktop.jpg) |
| 1366 × 768 | [Ноутбук](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-responsive/compare-laptop.jpg) · [Таймер](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-responsive/compare-laptop-timer.jpg) · [Мастер](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-responsive/compare-laptop-wizard.jpg) |
| 1024 × 768 и 820 × 1180 | [Планшет горизонтально](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-responsive/compare-tablet-landscape.jpg) · [Планшет вертикально](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-responsive/compare-tablet.jpg) |
| 390 × 844 | [Телефон](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-responsive/compare-mobile.jpg) |

Проверены 15 размеров окна от 320 × 720 до 2560 × 1440. На всех трёх линиях проверены точка входа, обход подписей и анимация потока. Горизонтального переполнения нет. В браузере проверены пауза, продолжение таймера и отображение записанной короткой версии в итоге дня. На 1280 × 720 привычка с заданным временем и местом сохранена через компактный мастер. Проверка типов, линтер и сборка прошли.

## Гьяллархорн

Пять состояний сверены с референсами при ширине окна 1536 CSS px. В каждой паре слева исходный макет 1536 × 1024 px, справа снимок локального приложения при 1536 × 1024 CSS px с обрезкой браузера до 1526 × 1017 px. Обе половины приведены к 768 × 512 px.

| Состояние | Сравнение |
| --- | --- |
| Панель привычек | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/gjallarhorn-compare-dashboard.jpg) |
| Все поля в боковой панели | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/gjallarhorn-compare-add-panel.jpg) |
| Шаг «Действие и смысл» | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/gjallarhorn-compare-wizard-open.jpg) |
| Шаг «Сигнал и награда» | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/gjallarhorn-compare-wizard-cue.jpg) |
| Работающий таймер с накопленным временем | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/gjallarhorn-compare-running.jpg) |

### Замечания и исправления

- P2. Кнопка настройки переносилась под действия в главной сцене. Перенесена к заголовку привычки, высота сцены и карточек уменьшена, созвездие помещается на первом экране при 1536 × 1024. [Первый вариант](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/candidate-dashboard.jpg) · [После правки](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/final-dashboard.jpg).
- P2. Боковая форма сдвигала заголовок и кнопки за границы окна при переключении вида. Уплотнены поля и отступы, при смене вида прокрутка возвращается к началу формы. При 1536 × 1024 видимая и полная высота панели совпадают. [Первый вариант](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/compare-first-add-panel.jpg) · [После правки](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/gjallarhorn-compare-add-panel.jpg).
- P2. Карточка смысла в правой колонке стояла заметно ниже верхнего края таймера. Колонка выровнена по верху, действие перенесено внутрь циферблата. На мобильных ширинах орнамент кольца и звёзды цитаты уменьшены, горизонтальное переполнение устранено. [Таймер на 390 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/mobile-timer.jpg) · [Таймер на 320 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/mobile-320-timer.jpg) · [Мастер на 390 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/mobile-wizard.jpg).

На вкладке используются ночной фон, три цветовых канала и отдельная иллюстрация рога с прозрачностью. Интерфейс использует типографику «Кроны» и табличные цифры для таймера и XP. Семь звёзд соответствуют семи календарным дням. Связанный навык показывает фактический XP и порог следующего уровня. Время на циферблате зависит от момента снимка. [Рог](C:/myapp/public/crown/gjallarhorn.webp) · [Фон](C:/myapp/public/crown/gjallarhorn-sky.webp).

### Проверка сценариев

- Проверены создание и правка через мастер и боковую панель, обязательное поле короткой версии, оба вида сигнала, перенос четвёртой привычки в «На потом», просмотр завтрашнего плана и сохранение правок после перезагрузки.
- Проверены пауза и продолжение отсчёта, восстановление сессии при перезагрузке вкладки, изменение световой дуги, переход к двум минутам, отдельная отметка короткой версии, повышение её до полной и возврат предыдущей отметки и XP при отмене. Награда показана после записи. [Завершение короткой версии](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/gjallarhorn-qa/completion.jpg).
- Проверены анимации света в покое, переходы между состояниями, закрытие по Escape и возврат фокуса на кнопку. Панель и таймер проверены при ширинах 320 и 390 px, мастер при 390 px. На системное сокращение движения реагируют стили и анимации интерфейса.
- Изолированные проверки расчётов прошли для паузы, предела отсчёта, короткой версии, окна возврата, трёх активных привычек и загрузки прежних данных. Типы, линтер и сборка прошли, в чистом браузерном запуске ошибок и предупреждений нет. Новые свойства плана опциональны для прежних записей.

final result: passed

## Bivrest Tracker

Сверены три состояния со значениями из референсов. В парных снимках слева референс 1402 × 1122 px, справа соответствующая часть работающего трекера. Снимки приложения получены при 1536 × 1280 CSS px и плотности 1×. Из кадра 1526 × 1178 px выделена область трекера без шапки «Кроны». Для сравнения обе части приведены к 701 × 561 px.

| Состояние | Сравнение |
| --- | --- |
| График и подсказка при наведении | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/bivrest-compare-hover.jpg) |
| Раскрытая карточка сферы | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/bivrest-compare-detail.jpg) |
| Добавление «Прогулки» в 18:30 и пересчёт плана | [Снимок рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/bivrest-compare-plan.jpg) |

### Замечания и повторная проверка

- P2. В первом сравнении засветка столбцов была слабой, а вертикальная шкала начиналась ниже. Скорректированы положение и ширина столбцов, высота сцены и свечение на концах. Выбранная сфера выделяется двойным контуром. [До правок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/compare-first-hover.jpg) · [После правок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/bivrest-compare-hover.jpg).
- P2. Звезда диалога была привязана к заголовку. Перенесена к верхней рамке, разделитель под заголовком убран, кнопка закрытия увеличена, затемнение фона ослаблено. [До правок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/compare-first-plan.jpg) · [После правок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/bivrest-compare-plan.jpg).
- P2. На ширине 390 px ранняя прокрутка оставляла верх карточки у нижнего края экрана, на отметке 709 px. Теперь прокрутка следует за раскрытием и ставит верх карточки около 90 px. После закрытия позиция и фокус возвращаются к графику. [Карточка на 390 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/mobile-detail.jpg) · [Диалог на 390 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/mobile-plan.jpg) · [Диалог на 320 px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/bivrest-qa/mobile-320-plan.jpg).

Заголовок переименован в Bivrest Tracker, числовые показатели используют табличные цифры. Фон с орбитами воссоздан в отдельном WebP. В форме используются системные поля даты и времени. Значки занятий берутся из связанных навыков и сфер.

### Проверка сценариев

- Проверены первый рост столбцов, движение света в покое, подсказка мышью и клавиатурой, изменение ширины графика, открытие и закрытие карточки и окна, подсветка при сохранении. Системное сокращение движения отключает декоративные анимации и плавную прокрутку.
- Проверены день, неделя, месяц, дополнительные показатели, листание сфер, сохранение после перезагрузки и отдельный учёт времени с таймера. План спорта вырос с 7 ч 30 мин до 8 ч после добавления прогулки, а недельная цель сохранилась после изменения с 10 до 12 часов. Попытка добавить занятие на занятое время оставила план без изменений.
- Проверки расчётов охватили границы недели и месяца, високосный февраль, цели, перевыполнение, записи таймера вне расписания и группировку занятий. Проверки типов, линтер и сборка прошли. В проверенных сценариях консоль браузера без ошибок. Миграция данных не требуется.

final result: passed

## Общий стиль атласа

Визуальный источник — [карта Иггдрасиля](C:/treegamification/exec-50baebcd-85f9-4a72-bec1-c4da515eecb5.png) и три мира из приложенных изображений. На «Сегодня», «Привычках», «Плане» и «Итогах» перенесён визуальный язык источника, а не композиция карты: у этих экранов своё содержимое. Карта, её анимация и локальная библиотека сохранены.

- [Карта рядом с референсом](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/compare-atlas-tree.jpg) · [Шапка крупно](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/compare-atlas-masthead.jpg). Один и тот же вид карты после появления ветвей, тема «Звёздная ночь», окно 1536 × 1024 CSS px. Референс 1536 × 1024 px, браузерный снимок 1526 × 1017 px. При сравнении обе стороны приведены к 768 × 512 px; для шапки использован одинаковый относительный отступ и масштаб.
- [Сегодня](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/today.jpg) · [Привычки](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/habits.jpg) · [План](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/plan.jpg) · [Итоги](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/review.jpg) · [Детали навыка](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/skill-detail.jpg). Состояния с демонстрационными данными, 1536 × 1024 CSS px.
- [Сегодня, телефон](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/mobile-today.jpg) · [Привычки, телефон](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/mobile-habits.jpg) · [План, телефон](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/mobile-plan.jpg). Ширина окна 390 × 844 CSS px, снимки 380 × 822 px; мобильного референса нет. [Настройки при 320 × 720 CSS px](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/mobile-settings.jpg), снимок 310 × 698 px.
- [Северный пергамент](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/light-today.jpg) · [Полярное сияние](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/glass-habits.jpg) · [Таймер](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/timer.jpg) · [Форма задачи](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/create-task.jpg).

### Замечания и исправления

| Приоритет | Первое наблюдение | Подтверждение правки |
| --- | --- | --- |
| P2 | На [первом снимке плана](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/candidate-plan.jpg) правая стрелка календаря переносилась на следующую строку, увеличивая панель. | Дата и стрелки закреплены в одной сетке. Проверено в [плане на компьютере](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/plan.jpg) и [на телефоне](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/mobile-plan.jpg); выбор дня и возврат на сегодня работают. |
| P2 | На [первом снимке привычек](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/candidate-habits.jpg) пустота под коротким списком отталкивала дневник вниз. | Привычки и дневник собраны в одну колонку, история и график — в другую. Листья обрамляют один медальон вместо двух конкурирующих колец. [Экран после правки](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/habits.jpg). |
| P2 | Первая цифра [сводки недели](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/candidate-review.jpg) стояла вплотную к левому краю. | У трёх показателей одинаковые отступы. Заглавная область плана и итогов компактнее, основные данные видны выше. [Итоги после правки](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/atlas-qa/review.jpg). |

Размеры и веса шрифтов сверены по шапке и заголовкам, числовые показатели выровнены табличными цифрами. Шапка отличается от референса намеренно: здесь есть пятый раздел, поиск и настройки. Синие, зелёные и бронзовые акценты повторяют палитру карты. Новый фон фьорда и скандинавское плетение — отдельные оптимизированные WebP-изображения, а медальоны и иллюстрации миров переиспользованы из карты. Поля, подписи и действия остаются текстом, а не частью изображений. Отдельные оттенки свечения и мелкие детали орнаментов могут отличаться от референса.

### Проверка сценариев

- Проверены все пять разделов при ширине 1536, 390 и 320 CSS px, отсутствие горизонтального переполнения и видимость мобильной навигации. Дополнительно проверены шапка и карта при ширине 720 и 900 px.
- На демонстрационных данных проверены дата и недельная лента плана, создание и перенос задачи, таймер, отметка приоритета и короткой привычки, дневник, итоги недели и сохранение после перезагрузки. Проверены закрытие дня, форма английского и переход через поиск с клавиатуры.
- Проверены раскрытие Асгарда, карточка навыка, начисление 25 XP, статистика и библиотека. Три оформления переключаются; карта остаётся ночной.
- В консоли браузера нет ошибок. Сборка, проверка типов и линтер прошли. Формат и ключи хранения не изменены; миграция не нужна.

## Первоначальная проверка вкладки «Навыки»

### Результат

После повторного сравнения нет открытых замечаний P0–P2. Проверка выполнена на локальном [приложении](http://127.0.0.1:5173/) в отдельном профиле Chrome.

### Референсы и снимки

Пять референсов и пять снимков приложения имеют исходное разрешение 1536 × 1024 px. Снимки сделаны при размере окна 1536 × 1024 CSS px и плотности 1×. В парных изображениях референс слева, приложение справа, обе стороны уменьшены до одинакового масштаба.

| Состояние | Референс | Приложение | Сравнение |
| --- | --- | --- | --- |
| Иггдрасиль, общий вид | [Изображение 4](C:/treegamification/exec-50baebcd-85f9-4a72-bec1-c4da515eecb5.png) | [Снимок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-overview.png) | [Общий вид](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/compare-crown-overview.jpg), [узел и ствол крупно](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/focus-crown-overview.jpg) |
| Асгард, раскрыта «Концентрация» | [Изображение 3](C:/treegamification/exec-356f4137-eabe-43f4-8135-30d63c8d3edc.png) | [Снимок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-asgard.png) | [Общий вид](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/compare-crown-asgard.jpg), [навыки и карточка крупно](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/focus-crown-asgard.jpg) |
| Мидгард, раскрыто «Движение» | [Изображение 5](C:/treegamification/exec-f6442585-3a42-4758-8a2c-ac43aa89e455.png) | [Снимок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-midgard.png) | [Общий вид](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/compare-crown-midgard.jpg) |
| Альвхейм, раскрыто «Письмо» | [Изображение 1](C:/treegamification/exec-3db352f2-50cb-4133-a08a-913211e94dac.png) | [Снимок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-alfheim.png) | [Общий вид](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/compare-crown-alfheim.jpg) |
| «Глубокая работа», уровень 2 | [Изображение 2](C:/treegamification/exec-77d6b43b-9b86-4ede-87c7-60633e33edc2.png) | [Снимок](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-detail.png) | [Общий вид](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/compare-crown-detail.jpg), [панель прогресса крупно](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/focus-crown-detail.jpg) |

На картах миров снимки показывают профиль до записи практики. В деталях показан уровень 2 после семи тестовых сессий. Шкала опирается на существующую механику XP и поэтому содержит восемь шагов на этом уровне. На мобильном экране панель прогресса расположена под схемой уровней. Мобильный референс отсутствует. [Мобильный сценарий, 390 × 844](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/mobile-flow.jpg) · [Планшет, 900 × 900](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-tablet.png)

### Замечания и повторная проверка

| Приоритет | Первый просмотр | Исправление и проверка |
| --- | --- | --- |
| P1 | Чёрный прямоугольник медальона закрывал фон и часть ствола Иггдрасиля. | Фон изображения переведён в альфа-канал, перенастроено свечение. На [крупном снимке](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/focus-crown-overview.jpg) фон и ствол видны по всему периметру. |
| P2 | В общей карте миры наследовали один цвет. Световые ответвления выглядели одинаковыми лучами. | Заданы три палитры и отдельные кривые для стволов, развилок и листьев. Проверено на [сравнении общей карты](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/compare-crown-overview.jpg) и в [записи анимации](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-motion.mp4). |
| P2 | Карточки миров использовали одинаковую композицию. На узком экране сведения о навыке сдвигали действия ниже. | У карт появились отдельные варианты карточек. В мобильных деталях действия стоят сразу после карты уровней. Названия листьев помещаются в карту при ширине 900 px. [Сценарий на телефоне](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/mobile-flow.jpg) · [Снимок планшета](C:/Users/Never/.codex/visualizations/2026/11/18/01a1ede7-37f8-7f41-a02d-066b4adc9023/crown-qa/crown-tablet.png) |

Проверены крупные и малые подписи, гротеск с системным шрифтом в качестве запасного, межстрочные интервалы, выравнивание карты и панелей, переносы, тёмно-синий фон, оттенки трёх миров, контраст кнопок и табличные цифры шкал. Фон, медальоны, звёзды, листья, горы и орнамент переизданы отдельными WebP-ресурсами. Небольшие различия в рисунке орбит и плотности свечения относятся к P3. Меню «Мои навыки» и ссылка на статистику добавлены для доступа к существующим функциям.

### Проверка сценариев

- В браузере пройдены раскрытие и сворачивание ветвей, перемещение светового импульса, выбор навыка, условие открытия, изменение масштаба и сброс карты.
- Проверены пустая и заполненная история, начисление XP, переход на следующий уровень, восстановление данных после перезагрузки, создание связанной задачи и отмена создания. Английский продолжает существующую историю навыка.
- Проверены выбор узла и открытие карточки мышью при ширине 390 и 900 px, а также режим уменьшенного движения. Ошибок выполнения и загрузки ресурсов браузер не зарегистрировал.
- Сборка, проверка типов и линтер прошли. Миграция пользовательских данных не требуется.

final result: passed


## Летопись активности

Референс показывает двенадцатинедельный круг с Уроборосом, сводку справа и шкалу интенсивности внизу. На первом предпросмотре открыли «Итоги» с демоданными и выбранной текущей неделей. В кадре 1270 × 714 px видны круг, золотая рамка, зелёная шкала, недельная сводка и медальон. Референс имеет размер 1536 × 1024 px и показывает десятую неделю. [Референс](C:/Users/Never/AppData/Local/Temp/codex-clipboard-29a5b5bb-c372-4824-bf99-d86752673a8b.png).

- [P2] На первом просмотре заголовок и подпись числа в показателе серии переносились на вторую строку. Уменьшен размер заголовка на средних экранах, слова «день», «дня» и «дней» набраны меньшим кеглем.
- Круг содержит 84 живые ячейки. Оттенки отражают интенсивность по записям. Золотая подсветка отмечает выбранную неделю. Числа, даты и доли берутся из текущих данных.
- Проверены расчёты на неполной и пустой неделях, полный и короткий форматы привычек, таймер меньше минуты и переход к архивному периоду. Проверено построение 12 секторов в текущем и архивном окнах.

После правки браузерный инструмент перестал быть доступен. Финальный снимок, сравнение при размере референса и проверка мобильного взаимодействия в браузере ожидают повторного просмотра.

final result: blocked


## Оковы Фенрира и Чаша Сигюн

Сверены сцена у ночного фьорда и открытая Чаша при ширине 1672 CSS px. Сравнение показано в браузерной проверке вместе с исходниками. На снимках интерфейса обрезана область вертикальной полосы прокрутки. Номер дня, сфера, записи и таймер взяты из тестового сценария. [Оковы, референс](C:/Users/Never/AppData/Local/Temp/codex-clipboard-951b711d-15c3-4326-91ce-adc150d1ee1f.png) · [Чаша, референс](C:/Users/Never/AppData/Local/Temp/codex-clipboard-734c446b-4545-4ff8-b004-ff7d6e2b1c6b.png).

- [Исправлено] Заголовок Чаши и действие ловли переносились на две строки на широком экране. Уменьшены боковые орнаменты, скорректированы размеры заголовка и кнопки. На ширине референса обе надписи помещаются в одну строку.
- [Исправлено] Панель действий «Оков» выходила за нижний край первого экрана. На ширине референса кнопки полностью видны. На ширине 834 px сцена остаётся двухколоночной. На 390 и 320 px чаша и кнопки помещаются без горизонтальной прокрутки.
- [Исправлено] После открытия страницы React предупреждал об атрибуте приоритета загрузки. Атрибут удалён. Повторный запуск и открытие диалога прошли без ошибок и предупреждений в консоли страницы.
- В браузере проверены создание оков, выбор вехи, пауза и продолжение, «Шёпот Локи», падение капли и всплеск. Двойное нажатие сохраняет один порыв после перезагрузки. Escape закрывает Чашу. Новый отсчёт появляется в журнале. Изолированная проверка хранилища подтверждает +15 XP профилю и привязанному навыку, сохранение рекорда и начисленных XP после нового отсчёта.

final result: passed

## Источник Мимира

Сверены формы подключения на ПК, выбор подсказки и чат на 390 px, а также формы на 320 px. Тёмная водная текстура, золотой разделитель, бирюзовые акценты и медальон воспроизведены отдельными элементами. На телефоне вкладки идут в два ряда, а счётчики атласа размещены в трёх колонках. [Референс формы](C:/Users/Never/AppData/Local/Temp/codex-clipboard-501f1b27-1777-43ce-aff3-9243bc1aa86f.png) · [Референс чата](C:/Users/Never/AppData/Local/Temp/codex-clipboard-639dadf1-fae6-4ef3-9ee8-beaed16d7917.png).

В браузере проверены открытие панели на локальном сервере, восстановление черновика после закрытия, показ и скрытие ключа, ошибка OpenRouter, форма SYNTX.AI, ответ, остановка запроса и добавление сессии из ответа. Запросы для проверки отправлялись отдельному локальному тестовому серверу. На ширине 320 px горизонтального переполнения нет. Сборка, линтер и 14 серверных тестов прошли.

final result: passed

## Рагнарёк

Вкладка добавлена в существующее окно настроек. С референсами сверены медальон с мечом на фоне фьорда, форма подтверждения с Суртуром и огненная сцена с выбранными медальонами. На телефоне при ширине 390 px выбор разделов показан вертикальным списком, а Суртур расположен над формой подтверждения.

В отдельной локальной копии проверены резервная копия, отмена, проверка слова, удаление только расписания, анимация и сброс оставшихся разделов. После очистки расписания счётчики миров и навыков сохранились. После перезагрузки подтверждено пустое состояние. Браузер не зарегистрировал ошибок. Сборка и линтер прошли.

final result: passed
