/**
 * Built-in procedural high-contrast sample artworks rendered onto an offscreen canvas
 * so users can test AlyaVector immediately with zero external image dependencies.
 */

export interface SamplePreset {
  id: string;
  nameId: string;
  nameEn: string;
  subtitleId: string;
  subtitleEn: string;
  recommendedColors: number;
  recommendedLayers: number;
  render: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'cel-portrait',
    nameId: 'Karakter Anime Cel',
    nameEn: 'Cel-Shaded Character',
    subtitleId: 'Ilustrasi berlapis warna hangat · ideal untuk 8–12 warna',
    subtitleEn: 'Warm cel-shaded illustration · ideal for 8–12 colors',
    recommendedColors: 10,
    recommendedLayers: 220,
    render: (ctx, w, h) => {
      // Warm sunset backdrop
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#4E2212');
      bg.addColorStop(0.5, '#A84B1D');
      bg.addColorStop(1, '#E68A2E');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft bokeh circles
      const bokeh = [
        [w * 0.14, h * 0.22, w * 0.14, '#F5B547'],
        [w * 0.85, h * 0.18, w * 0.16, '#FFD77A'],
        [w * 0.82, h * 0.62, w * 0.11, '#F29F3D'],
        [w * 0.12, h * 0.72, w * 0.13, '#C75E1E'],
      ] as const;
      for (const [bx, by, br, col] of bokeh) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beret hat
      ctx.fillStyle = '#3B1E14';
      ctx.beginPath();
      ctx.ellipse(w * 0.56, h * 0.21, w * 0.34, h * 0.18, 0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#6B341E';
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.16, w * 0.22, h * 0.08, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Back hair silhouette
      ctx.fillStyle = '#E67C6E';
      ctx.beginPath();
      ctx.moveTo(w * 0.24, h * 0.36);
      ctx.quadraticCurveTo(w * 0.15, h * 0.68, w * 0.08, h * 0.92);
      ctx.lineTo(w * 0.92, h * 0.92);
      ctx.quadraticCurveTo(w * 0.86, h * 0.65, w * 0.78, h * 0.35);
      ctx.closePath();
      ctx.fill();

      // Right lit hair mass (golden cream)
      ctx.fillStyle = '#FFF0C2';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.22);
      ctx.quadraticCurveTo(w * 0.83, h * 0.25, w * 0.86, h * 0.72);
      ctx.quadraticCurveTo(w * 0.91, h * 0.84, w * 0.96, h * 0.96);
      ctx.lineTo(w * 0.5, h * 0.96);
      ctx.closePath();
      ctx.fill();

      // Ribbon stripes on right
      ctx.fillStyle = '#E89B4B';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.77, h * (0.43 + i * 0.04));
        ctx.lineTo(w * 0.94, h * (0.49 + i * 0.05));
        ctx.lineTo(w * 0.91, h * (0.52 + i * 0.05));
        ctx.lineTo(w * 0.75, h * (0.46 + i * 0.04));
        ctx.closePath();
        ctx.fill();
      }

      // Coat shoulders
      ctx.fillStyle = '#9E2A22';
      ctx.beginPath();
      ctx.moveTo(w * 0.26, h * 1.0);
      ctx.quadraticCurveTo(w * 0.33, h * 0.82, w * 0.5, h * 0.81);
      ctx.quadraticCurveTo(w * 0.68, h * 0.82, w * 0.76, h * 1.0);
      ctx.closePath();
      ctx.fill();

      // Shirt collar
      ctx.fillStyle = '#FFF5D6';
      ctx.beginPath();
      ctx.moveTo(w * 0.38, h * 0.82);
      ctx.lineTo(w * 0.5, h * 0.94);
      ctx.lineTo(w * 0.62, h * 0.82);
      ctx.closePath();
      ctx.fill();

      // Ribbon tie
      ctx.fillStyle = '#2A1812';
      ctx.beginPath();
      ctx.moveTo(w * 0.43, h * 0.92);
      ctx.lineTo(w * 0.5, h * 0.88);
      ctx.lineTo(w * 0.57, h * 0.92);
      ctx.lineTo(w * 0.54, h * 1.0);
      ctx.lineTo(w * 0.46, h * 1.0);
      ctx.closePath();
      ctx.fill();

      // Neck & shadow
      ctx.fillStyle = '#F7C97E';
      ctx.fillRect(w * 0.44, h * 0.74, w * 0.12, h * 0.12);
      ctx.fillStyle = '#D98E54';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.77, w * 0.06, h * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();

      // Face base
      ctx.fillStyle = '#FFE49E';
      ctx.beginPath();
      ctx.moveTo(w * 0.31, h * 0.42);
      ctx.quadraticCurveTo(w * 0.3, h * 0.67, w * 0.42, h * 0.75);
      ctx.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.58, h * 0.75);
      ctx.quadraticCurveTo(w * 0.71, h * 0.67, w * 0.7, h * 0.42);
      ctx.quadraticCurveTo(w * 0.5, h * 0.25, w * 0.31, h * 0.42);
      ctx.closePath();
      ctx.fill();

      // Left face warm shadow cel
      ctx.fillStyle = '#F5BA73';
      ctx.beginPath();
      ctx.moveTo(w * 0.31, h * 0.42);
      ctx.quadraticCurveTo(w * 0.3, h * 0.67, w * 0.42, h * 0.75);
      ctx.quadraticCurveTo(w * 0.47, h * 0.78, w * 0.48, h * 0.77);
      ctx.quadraticCurveTo(w * 0.41, h * 0.64, w * 0.43, h * 0.42);
      ctx.closePath();
      ctx.fill();

      // Blush cheeks
      ctx.fillStyle = '#F28E6B';
      ctx.beginPath();
      ctx.ellipse(w * 0.38, h * 0.61, w * 0.055, h * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.62, h * 0.61, w * 0.055, h * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();

      // Happy closed eyes
      ctx.strokeStyle = '#3B1E14';
      ctx.lineWidth = w * 0.018;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(w * 0.4, h * 0.57, w * 0.055, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.61, h * 0.57, w * 0.055, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      // Smile
      ctx.lineWidth = w * 0.011;
      ctx.beginPath();
      ctx.arc(w * 0.505, h * 0.64, w * 0.04, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();

      // Front bangs — left shaded pink
      ctx.fillStyle = '#E87E74';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.22);
      ctx.quadraticCurveTo(w * 0.22, h * 0.26, w * 0.24, h * 0.54);
      ctx.lineTo(w * 0.32, h * 0.48);
      ctx.lineTo(w * 0.35, h * 0.54);
      ctx.lineTo(w * 0.4, h * 0.45);
      ctx.lineTo(w * 0.44, h * 0.52);
      ctx.lineTo(w * 0.5, h * 0.44);
      ctx.closePath();
      ctx.fill();

      // Front bangs — right bright cream
      ctx.fillStyle = '#FFF5D6';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.22);
      ctx.quadraticCurveTo(w * 0.78, h * 0.26, w * 0.77, h * 0.55);
      ctx.lineTo(w * 0.69, h * 0.46);
      ctx.lineTo(w * 0.64, h * 0.53);
      ctx.lineTo(w * 0.59, h * 0.45);
      ctx.lineTo(w * 0.54, h * 0.53);
      ctx.lineTo(w * 0.5, h * 0.44);
      ctx.closePath();
      ctx.fill();

      // Hair crown highlight band
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = w * 0.02;
      ctx.beginPath();
      ctx.arc(w * 0.52, h * 0.44, w * 0.21, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();

      // Crisp dark ink hair accents
      ctx.strokeStyle = '#3B1E14';
      ctx.lineWidth = w * 0.008;
      for (const xPos of [0.32, 0.4, 0.5, 0.59, 0.69]) {
        ctx.beginPath();
        ctx.moveTo(w * xPos, h * 0.31);
        ctx.lineTo(w * xPos, h * 0.47);
        ctx.stroke();
      }
    },
  },
  {
    id: 'alpine-dusk',
    nameId: 'Lanskap Gunung Senja',
    nameEn: 'Alpine Dusk Landscape',
    subtitleId: 'Siluet berlapis & gradien · cocok untuk animasi parallax AM',
    subtitleEn: 'Layered silhouettes & sky · great for Alight Motion parallax',
    recommendedColors: 8,
    recommendedLayers: 120,
    render: (ctx, w, h) => {
      // Sky bands
      const bands = ['#161B2E', '#253152', '#474B74', '#875776', '#D47B6A', '#F4B97E'];
      const bandH = (h * 0.62) / bands.length;
      bands.forEach((col, idx) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, idx * bandH, w, bandH + 2);
      });

      // Sun
      ctx.fillStyle = '#FFF2C6';
      ctx.beginPath();
      ctx.arc(w * 0.52, h * 0.44, w * 0.13, 0, Math.PI * 2);
      ctx.fill();

      // Distant mountains
      ctx.fillStyle = '#3D3B5C';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.lineTo(w * 0.18, h * 0.42);
      ctx.lineTo(w * 0.36, h * 0.55);
      ctx.lineTo(w * 0.58, h * 0.36);
      ctx.lineTo(w * 0.78, h * 0.52);
      ctx.lineTo(w, h * 0.44);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Midground ridges
      ctx.fillStyle = '#252640';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.68);
      ctx.lineTo(w * 0.26, h * 0.52);
      ctx.lineTo(w * 0.48, h * 0.66);
      ctx.lineTo(w * 0.76, h * 0.49);
      ctx.lineTo(w, h * 0.64);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Lake reflection
      ctx.fillStyle = '#181C30';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      ctx.fillStyle = '#F4B97E';
      for (let i = 0; i < 6; i++) {
        const rw = w * (0.22 - i * 0.025);
        ctx.fillRect(w * 0.52 - rw / 2, h * (0.75 + i * 0.036), rw, h * 0.014);
      }

      // Foreground pine hills
      ctx.fillStyle = '#0E111D';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.78);
      ctx.quadraticCurveTo(w * 0.25, h * 0.73, w * 0.38, h * 0.86);
      ctx.lineTo(w * 0.64, h * 0.86);
      ctx.quadraticCurveTo(w * 0.82, h * 0.72, w, h * 0.79);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    },
  },
  {
    id: 'kinetic-emblem',
    nameId: 'Emblem Vektor Presisi',
    nameEn: 'Precision Vector Emblem',
    subtitleId: 'Bentuk geometris tajam · uji akurasi sudut 100%',
    subtitleEn: 'Sharp geometric emblem · tests 100% corner accuracy',
    recommendedColors: 6,
    recommendedLayers: 60,
    render: (ctx, w, h) => {
      ctx.fillStyle = '#10141C';
      ctx.fillRect(0, 0, w, h);

      // Outer hexagon
      ctx.fillStyle = '#1D2432';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6;
        const x = w * 0.5 + Math.cos(ang) * w * 0.4;
        const y = h * 0.5 + Math.sin(ang) * h * 0.4;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      // Inner accent ring
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = w * 0.032;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, w * 0.28, 0, Math.PI * 2);
      ctx.stroke();

      // Stylized "A" wing mark
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.24);
      ctx.lineTo(w * 0.7, h * 0.7);
      ctx.lineTo(w * 0.59, h * 0.7);
      ctx.lineTo(w * 0.5, h * 0.47);
      ctx.lineTo(w * 0.41, h * 0.7);
      ctx.lineTo(w * 0.3, h * 0.7);
      ctx.closePath();
      ctx.fill();

      // Sky-blue crossbar triangle
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(w * 0.44, h * 0.62);
      ctx.lineTo(w * 0.56, h * 0.62);
      ctx.lineTo(w * 0.5, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // Warm gold top chevron
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(w * 0.42, h * 0.17);
      ctx.lineTo(w * 0.58, h * 0.17);
      ctx.lineTo(w * 0.5, h * 0.09);
      ctx.closePath();
      ctx.fill();
    },
  },
];

export function renderSampleToDataUrl(preset: SamplePreset, size = 512): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    preset.render(ctx, size, size);
  }
  return canvas.toDataURL('image/png');
}
