import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faArrowUpFromBracket,
  faChevronDown,
  faCode,
  faLayerGroup,
  faMobileScreenButton,
  faSliders,
} from '@fortawesome/free-solid-svg-icons';
import type { Lang } from '../lib/i18n';
import type { VectorizeOptions } from '../lib/vectorizer';
import { Button, CodeBlock, EASE, Segmented } from './ui';

interface GuideSectionProps {
  lang: Lang;
  onGoToConverter: () => void;
  onTriggerUpload: () => void;
  onApplyPresetOptions?: (patch: Partial<VectorizeOptions>) => void;
}

interface WorkflowStep {
  num: string;
  titleId: string;
  titleEn: string;
  summaryId: string;
  summaryEn: string;
  bulletsId: string[];
  bulletsEn: string[];
  tipId: string;
  tipEn: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    num: '01',
    titleId: 'Tambah, ganti, atau tempel gambar',
    titleEn: 'Add, replace, or paste your image',
    summaryId:
      'Gunakan strip film di bagian bawah kanvas untuk memasukkan satu atau banyak gambar, menukar gambar aktif, atau menempel tangkapan layar langsung dengan Ctrl+V.',
    summaryEn:
      'Use the filmstrip below the canvas to queue one or multiple images, swap the active image, or paste directly from your clipboard with Ctrl+V.',
    bulletsId: [
      'Klik Tambah untuk memasukkan PNG, JPG, WebP, atau GIF hingga 10 MB per file.',
      'Klik tombol Ganti jika ingin menukar gambar aktif tanpa menambah antrean baru.',
      'Tekan Ctrl+V (atau Cmd+V di Mac) kapan saja untuk menempel gambar dari clipboard.',
      'PNG transparan menjaga latar kosong dan lubang kontur di dalam bentuk secara otomatis.',
    ],
    bulletsEn: [
      'Click Add to queue PNG, JPG, WebP, or GIF files up to 10 MB each.',
      'Click Replace to swap the active image in place without adding a duplicate.',
      'Press Ctrl+V (or Cmd+V) anywhere to paste an image directly from your clipboard.',
      'Transparent PNGs automatically preserve cutout backgrounds and interior holes.',
    ],
    tipId:
      'Resolusi sumber 600–1500 px dengan kontras bersih memberi hasil kontur paling tajam.',
    tipEn:
      'Source images between 600–1500 px with clear edges yield the cleanest vector shapes.',
  },
  {
    num: '02',
    titleId: 'Pilih preset dan atur pelurusan garis',
    titleEn: 'Pick a preset and straightening level',
    summaryId:
      'Mulai dari empat preset di panel Trace. Mesin AlyaVector memadukan kuantisasi warna perseptual, penyerapan bintik mikro, dan pelurus tepi sub-piksel.',
    summaryEn:
      'Start from four presets in the Trace panel. AlyaVector combines perceptual color quantization, micro-speck absorption, and a sub-pixel staircase straightener.',
    bulletsId: [
      'Haluskan grain (1×–2×) meratakan bintik kompresi JPG sebelum warna dikelompokkan.',
      'Filter bintik (10–20 px²) menyerap serpihan kecil ke warna tetangga dominan.',
      'Pelurusan garis (0.75–1.10) menjaga diagonal dan sudut geometris bebas gerigi piksel.',
      'Pilih Garis lurus (M/L/Z) untuk logo atau Bezier (M/L/C/Z) untuk karakter anime dan foto.',
    ],
    bulletsEn: [
      'Smooth grain (1×–2×) flattens JPEG artifacts before color quantization.',
      'Speck filter (10–20 px²) merges tiny micro-regions into their dominant neighbor.',
      'Line straightening (0.75–1.10) keeps diagonals and sharp corners free of pixel stairs.',
      'Pick Straight (M/L/Z) for logos or Bezier (M/L/C/Z) for anime art and portraits.',
    ],
    tipId:
      'Untuk logo atau bentuk geometris murni, pilih preset Logo & Garis Lurus agar seluruh segmen memakai perintah L lurus.',
    tipEn:
      'For logos and geometric marks, pick Sharp Logo & Lines so segments emit pure straight L commands.',
  },
  {
    num: '03',
    titleId: 'Periksa hasil di atas kanvas',
    titleEn: 'Inspect the result on the workbench',
    summaryId:
      'Verifikasi akurasi warna dan kerapian kontur sebelum mengunduh XML menggunakan kontrol inspeksi di bilah atas kanvas.',
    summaryEn:
      'Verify color accuracy and contour geometry before exporting XML using the viewport toolbar controls.',
    bulletsId: [
      'Mode Bandingkan (tombol 2): seret garis pemisah antara gambar raster asli dan hasil vektor.',
      'Garis layer AM (tombol W): menampilkan kontur seleksi hijau #00F5A0 seperti editor Alight Motion.',
      'Putar susunan layer (tombol Spasi): memutar urutan kemunculan layer secara berurutan pada 60 fps.',
      'Inspektor Layer di kanan: saring per warna palet, cari nama bentuk, atau sembunyikan layer tertentu.',
    ],
    bulletsEn: [
      'Compare mode (key 2): drag the divider directly across original raster vs traced vector.',
      'AM wireframe (key W): overlays #00F5A0 contour lines matching Alight Motion’s path editor.',
      'Play layer build (Space): replays the stacking sequence smoothly at 60 fps.',
      'Right-hand Layer inspector: filter by palette swatch, search shape labels, or toggle visibility.',
    ],
    tipId:
      'Klik sebuah bentuk langsung di kanvas untuk menyorot dan melompat ke baris layer-nya di panel kanan.',
    tipEn:
      'Click any shape directly on the canvas to highlight and jump to its row in the right-hand inspector.',
  },
  {
    num: '04',
    titleId: 'Sesuaikan kanvas dan struktur XML 5.0',
    titleEn: 'Configure canvas and AM 5.0 XML structure',
    summaryId:
      'Buka tab Proyek AM untuk mengatur rasio kanvas, durasi, frame rate, titik pivot, serta kompatibilitas urutan tumpukan.',
    summaryEn:
      'Switch to the AM project tab to set canvas dimensions, duration, frame rate, layer pivot origin, and stack direction.',
    bulletsId: [
      'Setiap kontur keluar sebagai layer <shape> mandiri dengan ID 13 digit unik siap Edit Points.',
      'Urutan bawaan menaruh bentuk berarea terkurung terbesar di bawah agar garis tipis tidak menutupi detail wajah.',
      'Aktifkan Balik urutan layer jika versi Alight Motion di perangkat Anda membaca tumpukan XML dari atas ke bawah.',
      'Aktifkan Bungkus dalam grup (<embedScene>) bila ingin menggeser atau mengubah skala ribuan layer sekaligus.',
    ],
    bulletsEn: [
      'Each contour exports as an independent <shape> with a unique 13-digit ID ready for Edit Points.',
      'Default order places largest enclosed areas underneath so thin outlines never cover inner facial details.',
      'Toggle Reverse layer order if your Alight Motion build imports XML stacks top-to-bottom.',
      'Enable Wrap in group (<embedScene>) to move and scale thousands of layers as one unit.',
    ],
    tipId:
      'Titik pivot Tengah bentuk memudahkan Anda menganimasikan mata, rambut, atau bagian tubuh secara terpisah.',
    tipEn:
      'Shape center pivot places each layer’s anchor at its own geometric center for independent animation.',
  },
  {
    num: '05',
    titleId: 'Unduh dan impor ke Alight Motion',
    titleEn: 'Download and import into Alight Motion',
    summaryId:
      'Tekan Unduh XML (atau Ctrl+S) untuk menyimpan proyek .xml lalu bagikan langsung ke aplikasi Alight Motion di Android maupun iOS.',
    summaryEn:
      'Click Download XML (or press Ctrl+S) to save the .xml file and share it directly into Alight Motion on Android or iOS.',
    bulletsId: [
      'Android: buka Files atau ZArchiver, pilih file .xml, ketuk Bagikan, lalu pilih Alight Motion.',
      'iOS: simpan file .xml ke aplikasi Files, ketuk Share, lalu pilih Alight Motion.',
      'Buka tab Proyek di Alight Motion 5.0 — seluruh layer sudah tersusun dan siap diedit lewat Edit Points.',
      'Anda juga dapat mengunduh format .svg untuk penyuntingan lanjutan di Illustrator, Figma, atau Inkscape.',
    ],
    bulletsEn: [
      'Android: open Files or ZArchiver, select the .xml file, tap Share, and choose Alight Motion.',
      'iOS: save the .xml into the Files app, tap Share, and pick Alight Motion.',
      'Open the Projects tab in Alight Motion 5.0 — every layer arrives ready for Edit Points.',
      'You can also export standalone .svg for further editing in Figma, Illustrator, or Inkscape.',
    ],
    tipId: 'Gunakan tombol Salin XML bila ingin menempel struktur XML secara cepat ke editor kode.',
    tipEn: 'Use Copy XML whenever you want to paste the generated markup directly into a code editor.',
  },
];

interface MatrixRow {
  typeId: string;
  typeEn: string;
  colors: string;
  res: string;
  layers: string;
  smooth: string;
  curve: string;
  patch: Partial<VectorizeOptions>;
}

const PRESET_MATRIX: MatrixRow[] = [
  {
    typeId: 'Karakter anime cel-shaded',
    typeEn: 'Anime / cel-shaded art',
    colors: '48',
    res: '520 px',
    layers: '900',
    smooth: '0.45',
    curve: 'Bezier',
    patch: {
      colors: 48,
      traceResolution: 520,
      maxLayers: 900,
      minArea: 3,
      simplification: 0.45,
      curveMode: 'bezier',
      denoisePasses: 0,
      exactRegionColor: true,
      baseBackdrop: true,
    },
  },
  {
    typeId: 'Foto asli dan potret detail',
    typeEn: 'Real photo & portraits',
    colors: '96',
    res: '640 px',
    layers: '2000',
    smooth: '0.35',
    curve: 'Bezier + True Color',
    patch: {
      colors: 96,
      traceResolution: 640,
      maxLayers: 2000,
      minArea: 2,
      simplification: 0.35,
      curveMode: 'bezier',
      denoisePasses: 0,
      exactRegionColor: true,
      baseBackdrop: true,
    },
  },
  {
    typeId: 'Ilustrasi ringan ponsel',
    typeEn: 'Lightweight mobile project',
    colors: '32',
    res: '440 px',
    layers: '320',
    smooth: '0.65',
    curve: 'Bezier',
    patch: {
      colors: 32,
      traceResolution: 440,
      maxLayers: 320,
      minArea: 6,
      simplification: 0.65,
      curveMode: 'bezier',
      denoisePasses: 0,
      exactRegionColor: true,
      baseBackdrop: true,
    },
  },
  {
    typeId: 'Logo, bintang, dan ikon geometris',
    typeEn: 'Logos & geometric shapes',
    colors: '8',
    res: '460 px',
    layers: '160',
    smooth: '1.00',
    curve: 'Garis lurus (M/L/Z)',
    patch: {
      colors: 8,
      traceResolution: 460,
      maxLayers: 160,
      minArea: 8,
      simplification: 1.0,
      curveMode: 'polygon',
      denoisePasses: 1,
      exactRegionColor: false,
      baseBackdrop: false,
    },
  },
  {
    typeId: 'Stiker PNG transparan',
    typeEn: 'Transparent PNG sticker',
    colors: '14',
    res: '440 px',
    layers: '260',
    smooth: '0.80',
    curve: 'Bezier (Base OFF)',
    patch: {
      colors: 14,
      traceResolution: 440,
      maxLayers: 260,
      minArea: 8,
      simplification: 0.8,
      curveMode: 'bezier',
      denoisePasses: 1,
      exactRegionColor: true,
      baseBackdrop: false,
    },
  },
];

const XML_TAGS = [
  {
    id: 'scene',
    tag: '<scene>',
    code: `<?xml version='1.0' encoding='UTF-8' ?><!--
Created by Alight Motion (http://alightmotion.com)
5.0.273.1028425 (1028425)
-->
<scene title="AlyaVector" width="1080" height="1080" exportWidth="1080" exportHeight="1080" precompose="dynamicResolution" bgcolor="#ff000000" totalTime="2015" fps="60" modifiedTime="1797165562824" amver="1028425" ffver="106" am="com.alightcreative.motion/5.0.273.1028425" amplatform="android" retime="freeze" retimeAdaptFPS="false">`,
    descId:
      'Tag akar proyek Alight Motion 5.0.273 yang menyimpan dimensi kanvas (width × height), durasi (totalTime dalam ms), FPS, warna latar (#AARRGGBB), dan metadata kompatibilitas resmi.',
    descEn:
      'Root Alight Motion 5.0.273 project tag holding canvas dimensions, duration (ms), frame rate, background color (#AARRGGBB), and compatibility attributes.',
  },
  {
    id: 'shape',
    tag: '<shape>',
    code: `  <shape id="9971397250001" label="Bentuk 1" startTime="0" endTime="2015" fillType="color" mediaFillMode="fill">`,
    descId:
      'Setiap kontur warna menjadi satu layer <shape> mandiri dengan ID 13 digit unik, label urut, durasi, fillType="color", dan mediaFillMode="fill".',
    descEn:
      'Each traced contour becomes an independent <shape> layer with a unique 13-digit numeric ID, sequential label, duration, fillType="color", and mediaFillMode="fill".',
  },
  {
    id: 'transform',
    tag: '<location>',
    code: `    <transform>\n      <location value="540.000000,540.000000,0.000000" />\n    </transform>`,
    descId:
      'Menentukan titik pusat (pivot) layer di atas kanvas Alight Motion dengan presisi 6 desimal.',
    descEn:
      'Places the layer anchor point on the Alight Motion canvas at 6-decimal precision.',
  },
  {
    id: 'fillColor',
    tag: '<fillColor>',
    code: `    <fillColor value="#ffa2abe6" />`,
    descId:
      'Alight Motion memakai format heksadesimal #aarrggbb huruf kecil dengan kanal Alpha di depan ("ff" berarti solid 100%).',
    descEn:
      'Alight Motion expects lowercase #aarrggbb hex with the Alpha channel first ("ff" means 100% opaque).',
  },
  {
    id: 'path',
    tag: '<path d>',
    code: `    <path d="M 0.0 -100.0L -7.82 -49.38L -30.9 -95.11L 0.0 -100.0Z" />`,
    descId:
      'Koordinat kontur relatif terhadap titik pivot memakai sintaks native Alight Motion (M/L/Z untuk segmen lurus, C untuk kurva Cubic Bezier).',
    descEn:
      'Contour coordinates relative to the layer pivot using native Alight Motion syntax (M/L/Z for straight segments, C for Cubic Bezier arcs).',
  },
];

const FAQS_ID = [
  {
    q: 'Bagaimana agar hasil vektor tidak berbintik seperti pasir?',
    a: 'Aktifkan preset Foto 99% atau Anime Detail yang memakai penggabungan area mikro Ward-RAG. Untuk gambar JPG berbintik berat, naikkan Haluskan grain ke 1× atau 2× dan Filter bintik ke 12–20 px².',
  },
  {
    q: 'Apakah file XML ini terbaca langsung di Alight Motion 5.0?',
    a: 'Ya. Header <scene ... amver="1028425" amplatform="android">, atribut <shape fillType="color" mediaFillMode="fill">, ID 13 digit, serta sintaks <path d="..." /> mengikuti format resmi Alight Motion 5.0.273.',
  },
  {
    q: 'Mengapa urutan layer tampak terbalik saat dibuka di Alight Motion?',
    a: 'Sebagian build Alight Motion membaca urutan tag <shape> dari atas ke bawah sementara build lain dari bawah ke atas. Buka tab Proyek AM lalu aktifkan Balik urutan layer dan unduh ulang file XML.',
  },
  {
    q: 'Bagaimana agar garis logo atau bintang tetap lurus tanpa melengkung?',
    a: 'Pilih preset Logo & Garis Lurus atau ubah Tipe path ke Garis lurus (M/L/Z) dengan nilai Pelurusan garis antara 0.90 dan 1.10.',
  },
  {
    q: 'Apakah gambar saya dikirim ke server saat memakai studio Konverter?',
    a: 'Tidak. Seluruh proses pelacakan di halaman Konverter berjalan lokal di browser Anda melalui Web Worker. Server hanya dipanggil saat Anda memakai endpoint REST API /api/convert.',
  },
];

const FAQS_EN = [
  {
    q: 'How do I prevent grainy or sandy artifacts in the output?',
    a: 'Use the Photo 99% or Detailed Anime presets, which rely on water-tight Ward-RAG region merging. For noisy JPEGs, set Smooth grain to 1× or 2× and Speck filter to 12–20 px².',
  },
  {
    q: 'Is the exported XML compatible with Alight Motion 5.0?',
    a: 'Yes. The <scene ... amver="1028425" amplatform="android"> header, <shape fillType="color" mediaFillMode="fill"> attributes, 13-digit IDs, and <path d="..." /> syntax match Alight Motion 5.0.273.',
  },
  {
    q: 'Why do layers appear upside-down inside Alight Motion?',
    a: 'Some Alight Motion builds parse <shape> tags top-to-bottom while others parse bottom-to-top. Open the AM project tab, toggle Reverse layer order, and re-download the XML.',
  },
  {
    q: 'How do I keep logo edges and geometric stars completely straight?',
    a: 'Choose the Sharp Logo & Lines preset or set Path type to Straight (M/L/Z) with Line straightening around 0.90–1.10.',
  },
  {
    q: 'Are my images uploaded to a server in the Converter?',
    a: 'No. All tracing inside the Converter runs locally in your browser inside a Web Worker. The backend is only used when you call /api/convert.',
  },
];

export function GuideSection({
  lang,
  onGoToConverter,
  onTriggerUpload,
  onApplyPresetOptions,
}: GuideSectionProps) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [importPlatform, setImportPlatform] = useState<'android' | 'ios'>('android');
  const [activeXmlTag, setActiveXmlTag] = useState(XML_TAGS[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const activeStep = WORKFLOW_STEPS[activeStepIdx];
  const activeTagObj = XML_TAGS.find((t) => t.id === activeXmlTag) ?? XML_TAGS[0];
  const faqs = lang === 'id' ? FAQS_ID : FAQS_EN;

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="flex flex-col justify-between gap-6 border-b border-line pb-8 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <h1
            style={{ textWrap: 'balance' }}
            className="font-wide text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          >
            {lang === 'id'
              ? 'Panduan penggunaan AlyaVector dan impor ke Alight Motion.'
              : 'Using AlyaVector and importing into Alight Motion.'}
          </h1>
          <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
            {lang === 'id'
              ? 'Alur lengkap dari memilih gambar, menyetel kehalusan kontur, memeriksa garis layer, hingga membuka file XML 5.0 di Android dan iOS.'
              : 'The complete workflow from choosing an image and tuning contour smoothness to inspecting wireframes and opening AM 5.0 XML on Android and iOS.'}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="secondary" icon={faArrowUpFromBracket} onClick={onTriggerUpload}>
            {lang === 'id' ? 'Unggah gambar' : 'Upload image'}
          </Button>
          <Button variant="primary" iconRight={faArrowRight} onClick={onGoToConverter}>
            {lang === 'id' ? 'Buka konverter' : 'Open converter'}
          </Button>
        </div>
      </header>

      {/* 5-Step Workflow */}
      <section className="mt-10">
        <div className="mb-4 flex items-center gap-2">
          <FontAwesomeIcon icon={faSliders} className="text-accent" aria-hidden="true" />
          <h2 className="font-wide text-lg font-bold text-ink">
            {lang === 'id' ? 'Alur kerja 5 langkah' : 'Five-step workflow'}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="flex flex-col divide-y divide-line-2 overflow-hidden rounded-xl border border-line bg-surface">
            {WORKFLOW_STEPS.map((step, idx) => {
              const isAct = idx === activeStepIdx;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setActiveStepIdx(idx)}
                  className={`flex items-baseline gap-3 px-4 py-3 text-left transition-colors ${
                    isAct ? 'bg-accent-soft/75 text-ink' : 'hover:bg-sunken/70 text-ink-2'
                  }`}
                >
                  <span
                    className={`tnum font-mono text-[12px] font-semibold ${
                      isAct ? 'text-accent' : 'text-ink-3'
                    }`}
                  >
                    {step.num}
                  </span>
                  <span className="text-[13px] font-semibold leading-snug text-ink">
                    {lang === 'id' ? step.titleId : step.titleEn}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-line bg-surface p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStep.num}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE }}
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="tnum font-mono text-[13px] font-semibold text-accent">
                    {activeStep.num}
                  </span>
                  <h3 className="font-wide text-lg font-bold text-ink">
                    {lang === 'id' ? activeStep.titleId : activeStep.titleEn}
                  </h3>
                </div>

                <p className="mt-2.5 max-w-2xl text-[14px] leading-relaxed text-ink-2">
                  {lang === 'id' ? activeStep.summaryId : activeStep.summaryEn}
                </p>

                <ul className="mt-5 space-y-2.5">
                  {(lang === 'id' ? activeStep.bulletsId : activeStep.bulletsEn).map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-ink">
                      <span className="tnum mt-0.5 font-mono text-[12px] font-semibold text-accent">
                        {i + 1}.
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line-2 pt-4">
                  <p className="max-w-lg text-[12.5px] leading-relaxed text-ink-3">
                    {lang === 'id' ? activeStep.tipId : activeStep.tipEn}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={faArrowLeft}
                      disabled={activeStepIdx === 0}
                      onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                    >
                      {lang === 'id' ? 'Sebelumnya' : 'Previous'}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      iconRight={faArrowRight}
                      disabled={activeStepIdx === WORKFLOW_STEPS.length - 1}
                      onClick={() =>
                        setActiveStepIdx((i) => Math.min(WORKFLOW_STEPS.length - 1, i + 1))
                      }
                    >
                      {lang === 'id' ? 'Berikutnya' : 'Next'}
                    </Button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Android vs iOS Import Guide */}
      <section className="mt-12 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-2 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FontAwesomeIcon
              icon={faMobileScreenButton}
              className="text-accent"
              aria-hidden="true"
            />
            <h2 className="font-wide text-[15px] font-bold text-ink">
              {lang === 'id'
                ? 'Impor file XML ke Alight Motion'
                : 'Importing XML into Alight Motion'}
            </h2>
          </div>

          <Segmented<'android' | 'ios'>
            layoutKey="guide-platform"
            size="sm"
            label="Platform"
            value={importPlatform}
            onChange={setImportPlatform}
            options={[
              { value: 'android', label: 'Android' },
              { value: 'ios', label: 'iPhone / iPad (iOS)' },
            ]}
          />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={importPlatform}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="grid grid-cols-1 divide-y divide-line-2 sm:grid-cols-3 sm:divide-x sm:divide-y-0"
          >
            {importPlatform === 'android' ? (
              <>
                <ImportCell
                  num="01"
                  title={lang === 'id' ? 'Unduh file XML' : 'Download the XML'}
                  body={
                    lang === 'id'
                      ? 'Simpan hasil konversi ke folder Download atau kirim lewat Google Drive maupun WhatsApp.'
                      : 'Save the exported .xml to your Downloads folder or send via Google Drive or WhatsApp.'
                  }
                />
                <ImportCell
                  num="02"
                  title={lang === 'id' ? 'Bagikan ke Alight Motion' : 'Share to Alight Motion'}
                  body={
                    lang === 'id'
                      ? 'Buka Files atau ZArchiver, pilih file .xml tersebut, ketuk Bagikan, lalu pilih ikon Alight Motion.'
                      : 'Open Files or ZArchiver, pick the .xml file, tap Share, and select Alight Motion.'
                  }
                />
                <ImportCell
                  num="03"
                  title={lang === 'id' ? 'Edit dengan Edit Points' : 'Edit with Edit Points'}
                  body={
                    lang === 'id'
                      ? 'Proyek langsung muncul di tab Proyek dengan seluruh layer siap diubah atau dianimasikan.'
                      : 'The project appears directly in the Projects tab with every shape ready to animate.'
                  }
                />
              </>
            ) : (
              <>
                <ImportCell
                  num="01"
                  title={lang === 'id' ? 'Simpan ke aplikasi Files' : 'Save to Apple Files'}
                  body={
                    lang === 'id'
                      ? 'Unduh lewat Safari atau kirim melalui AirDrop ke aplikasi Files di iPhone maupun iPad.'
                      : 'Download via Safari or AirDrop from Mac into the Files app on iPhone or iPad.'
                  }
                />
                <ImportCell
                  num="02"
                  title={lang === 'id' ? 'Ketuk Share ke Alight Motion' : 'Tap Share to Alight Motion'}
                  body={
                    lang === 'id'
                      ? 'Buka file di aplikasi Files, ketuk tombol Share di pojok kiri bawah, lalu pilih Alight Motion.'
                      : 'Open the file in Files, tap the bottom-left Share button, and choose Alight Motion.'
                  }
                />
                <ImportCell
                  num="03"
                  title={lang === 'id' ? 'Periksa susunan layer' : 'Verify layer order'}
                  body={
                    lang === 'id'
                      ? 'Jika urutan layer tampak terbalik saat dibuka, aktifkan Balik urutan layer di tab Proyek AM.'
                      : 'If layers look reversed upon opening, toggle Reverse layer order in the AM project tab.'
                  }
                />
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Recommended Settings Matrix */}
      <section className="mt-12">
        <div className="mb-4 flex items-center gap-2">
          <FontAwesomeIcon icon={faLayerGroup} className="text-accent" aria-hidden="true" />
          <h2 className="font-wide text-lg font-bold text-ink">
            {lang === 'id'
              ? 'Setelan yang disarankan per jenis gambar'
              : 'Recommended settings by artwork type'}
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-line bg-sunken text-[12px] font-semibold text-ink-2">
                <th className="px-4 py-3">{lang === 'id' ? 'Jenis gambar' : 'Image type'}</th>
                <th className="px-4 py-3">{lang === 'id' ? 'Warna' : 'Colors'}</th>
                <th className="px-4 py-3">Trace</th>
                <th className="px-4 py-3">Max layer</th>
                <th className="px-4 py-3">{lang === 'id' ? 'Pelurusan' : 'Straighten'}</th>
                <th className="px-4 py-3">{lang === 'id' ? 'Kurva' : 'Curve'}</th>
                {onApplyPresetOptions && <th className="px-4 py-3 text-right" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2">
              {PRESET_MATRIX.map((row) => (
                <tr key={row.typeEn} className="transition-colors hover:bg-sunken/50">
                  <td className="px-4 py-3 font-medium text-ink">
                    {lang === 'id' ? row.typeId : row.typeEn}
                  </td>
                  <td className="tnum px-4 py-3 font-semibold text-accent">{row.colors}</td>
                  <td className="tnum px-4 py-3 text-ink-2">{row.res}</td>
                  <td className="tnum px-4 py-3 text-ink-2">{row.layers}</td>
                  <td className="tnum px-4 py-3 text-ink-2">{row.smooth}</td>
                  <td className="px-4 py-3 text-ink-2">{row.curve}</td>
                  {onApplyPresetOptions && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onApplyPresetOptions(row.patch)}
                      >
                        {lang === 'id' ? 'Terapkan' : 'Apply'}
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive XML Anatomy Explorer */}
      <section className="mt-12 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-2 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FontAwesomeIcon icon={faCode} className="text-accent" aria-hidden="true" />
            <h2 className="font-wide text-[15px] font-bold text-ink">
              {lang === 'id'
                ? 'Struktur tag XML Alight Motion 5.0'
                : 'Alight Motion 5.0 XML anatomy'}
            </h2>
          </div>

          <Segmented<string>
            layoutKey="guide-xml-tag"
            size="sm"
            label="Tag XML"
            value={activeXmlTag}
            onChange={setActiveXmlTag}
            options={XML_TAGS.map((item) => ({
              value: item.id,
              label: <span className="font-mono text-[12px]">{item.tag}</span>,
            }))}
          />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTagObj.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
          >
            <CodeBlock code={activeTagObj.code} language="xml" />
            <div className="border-t border-line-2 px-5 py-3.5 text-[13.5px] leading-relaxed text-ink-2">
              {lang === 'id' ? activeTagObj.descId : activeTagObj.descEn}
            </div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Troubleshooting Accordion */}
      <section className="mt-12">
        <h2 className="font-wide text-lg font-bold text-ink">
          {lang === 'id' ? 'Pertanyaan yang sering muncul' : 'Troubleshooting & FAQ'}
        </h2>
        <div className="mt-4 divide-y divide-line-2 overflow-hidden rounded-xl border border-line bg-surface">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-sunken/60"
                >
                  <span className="text-[13.5px] font-semibold text-ink">{item.q}</span>
                  <FontAwesomeIcon
                    icon={faChevronDown}
                    aria-hidden="true"
                    className={`shrink-0 text-[12px] text-ink-3 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-accent' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.16, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-3xl px-5 pb-4 text-[13.5px] leading-relaxed text-ink-2">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ImportCell({ num, title, body }: { num: string; title: string; body: string }) {
  return (
    <div className="p-5">
      <div className="tnum font-mono text-[12px] font-semibold text-accent">{num}</div>
      <h3 className="mt-1 text-[14px] font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{body}</p>
    </div>
  );
}
