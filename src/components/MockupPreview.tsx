import React, { useEffect, useRef } from 'react';
import { Share2 } from 'lucide-react';
import type { ComputedLayout, ProjectState } from '../types';
import { drawLabelToCanvas } from '../lib/labelCanvas';

interface MockupPreviewProps {
  project: ProjectState;
  layout: ComputedLayout;
  portraitCanvas: HTMLCanvasElement | null;
  qrCanvas: HTMLCanvasElement | null;
  onShareCard: () => void;
}

export const MockupPreview: React.FC<MockupPreviewProps> = ({
  project,
  layout,
  portraitCanvas,
  qrCanvas,
  onShareCard,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = 1080;
    const H = 640;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      // Soft sunlit desk studio scene
      const desk = ctx.createLinearGradient(0, 0, W, H);
      desk.addColorStop(0, '#F7F3EC');
      desk.addColorStop(0.55, '#EFEAE1');
      desk.addColorStop(1, '#E6DFD2');
      ctx.fillStyle = desk;
      ctx.fillRect(0, 0, W, H);

      // Warm window sunbeam diagonal
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(540, 0);
      ctx.lineTo(240, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const firstSubject =
        project.fields.subjectMode === 'single'
          ? project.fields.subject
          : project.fields.subjectMode === 'list'
            ? project.fields.subjectList.split(/[\n,;]+/)[0]?.trim() || 'Mathematics'
            : '';

      // Render crisp reusable stickers for each real-world item
      const nbSticker = document.createElement('canvas');
      drawLabelToCanvas(nbSticker, {
        project,
        portraitCanvas,
        subjectText: firstSubject,
        labelWMm: 90,
        labelHMm: 50,
        bleedMm: 0,
        pxPerMm: 5,
        isRound: false,
        cornerRadiusMm: 4,
        qrCanvas,
      });

      const miniSticker = document.createElement('canvas');
      drawLabelToCanvas(miniSticker, {
        project,
        portraitCanvas,
        subjectText: '',
        labelWMm: 65,
        labelHMm: 30,
        bleedMm: 0,
        pxPerMm: 5,
        isRound: false,
        cornerRadiusMm: 3,
        qrCanvas: null,
      });

      const roundSticker = document.createElement('canvas');
      drawLabelToCanvas(roundSticker, {
        project,
        portraitCanvas,
        subjectText: '',
        labelWMm: 52,
        labelHMm: 52,
        bleedMm: 0,
        pxPerMm: 5,
        isRound: true,
        cornerRadiusMm: 26,
        qrCanvas: null,
      });

      // === 1. SPIRAL SCHOOL NOTEBOOK (Left Hero) ===
      ctx.save();
      ctx.translate(290, 325);
      ctx.rotate(-0.045);

      // Soft cast shadow
      ctx.shadowColor = 'rgba(24,24,27,0.22)';
      ctx.shadowBlur = 34;
      ctx.shadowOffsetX = 12;
      ctx.shadowOffsetY = 22;

      // Cover
      const nbW = 365;
      const nbH = 472;
      const coverGrad = ctx.createLinearGradient(-nbW / 2, -nbH / 2, nbW / 2, nbH / 2);
      coverGrad.addColorStop(0, '#334155');
      coverGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = coverGrad;
      ctx.beginPath();
      ctx.roundRect(-nbW / 2, -nbH / 2, nbW, nbH, [8, 22, 22, 8]);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // Subtle paper spine stripe + linen sheen
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(-nbW / 2 + 24, -nbH / 2, 10, nbH);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(-nbW / 2, -nbH / 2, 20, nbH);

      // Spiral rings
      for (let i = 0; i < 15; i++) {
        const ry = -nbH / 2 + 28 + i * 29.5;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-nbW / 2 + 12, ry, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-nbW / 2 - 15, ry);
        ctx.quadraticCurveTo(-nbW / 2 - 2, ry - 5, -nbW / 2 + 12, ry);
        ctx.stroke();
      }

      // Sticker slapped cleanly onto notebook cover!
      const sw = 278;
      const sh = sw * (50 / 90);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.beginPath();
      ctx.roundRect(-sw / 2 + 10, -sh / 2 - 42, sw, sh, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.clip();
      ctx.drawImage(nbSticker, -sw / 2 + 10, -sh / 2 - 42, sw, sh);
      ctx.restore();

      // Subtle sticker corner highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-sw / 2 + 10, -sh / 2 - 42, sw, sh, 12);
      ctx.stroke();

      // Notebook caption
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPIRAL NOTEBOOK • 90 × 50 mm', 12, nbH / 2 - 28);
      ctx.restore();

      // === 2. INSULATED WATER BOTTLE (Right Back) ===
      ctx.save();
      ctx.translate(705, 315);
      ctx.rotate(0.03);

      // Bottle shadow
      ctx.shadowColor = 'rgba(24,24,27,0.2)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetX = 10;
      ctx.shadowOffsetY = 18;

      // Body
      const bw = 158;
      const bh = 365;
      const bodyGrad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
      bodyGrad.addColorStop(0, '#0284C7');
      bodyGrad.addColorStop(0.28, '#38BDF8');
      bodyGrad.addColorStop(0.65, '#0EA5E9');
      bodyGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2 + 44, bw, bh - 44, [38, 38, 22, 22]);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // Steel neck & cap
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-46, -bh / 2 + 22, 92, 26);
      const capGrad = ctx.createLinearGradient(-52, 0, 52, 0);
      capGrad.addColorStop(0, '#18181B');
      capGrad.addColorStop(0.4, '#3F3F46');
      capGrad.addColorStop(1, '#09090B');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(-52, -bh / 2 - 12, 104, 38, 10);
      ctx.fill();
      // Carry loop
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, -bh / 2 - 16, 26, Math.PI, 0);
      ctx.stroke();

      // Round die-cut waterproof sticker on bottle!
      const rSz = 114;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.25)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.beginPath();
      ctx.arc(0, 26, rSz / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.clip();
      ctx.drawImage(roundSticker, -rSz / 2, 26 - rSz / 2, rSz, rSz);
      ctx.restore();

      // Gloss cylindrical reflection over bottle & sticker
      const sheen = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
      sheen.addColorStop(0, 'rgba(0,0,0,0.16)');
      sheen.addColorStop(0.28, 'rgba(255,255,255,0.24)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0.03)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2 + 44, bw, bh - 44, [38, 38, 22, 22]);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#52525B';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOTTLE • 52 mm ROUND', 705, 522);

      // === 3. SLIM PENCIL / LUNCH BOX (Bottom Right Front) ===
      ctx.save();
      ctx.translate(820, 470);
      ctx.rotate(-0.06);

      ctx.shadowColor = 'rgba(24,24,27,0.22)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 14;
      const pw = 290;
      const ph = 112;
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#D6D3D1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 22);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();

      // Coral clasp band
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, 22, [22, 22, 0, 0]);
      ctx.fill();

      // Slim tag sticker on box
      const mw = 178;
      const mh = mw * (30 / 65);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.16)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.beginPath();
      ctx.roundRect(-mw / 2, -mh / 2 + 12, mw, mh, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.clip();
      ctx.drawImage(miniSticker, -mw / 2, -mh / 2 + 12, mw, mh);
      ctx.restore();
      ctx.restore();

      ctx.fillStyle = '#52525B';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PENCIL BOX • 65 × 30 mm', 835, 558);

      // Subtle corner studio badge
      ctx.fillStyle = '#3F3F46';
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `Real-Life Preview  •  ${project.fields.name || 'Student'}  •  ${layout.count} slips/sheet`,
        36,
        H - 28
      );
    };

    render();
    document.fonts?.ready.then(render);
  }, [project, layout, portraitCanvas, qrCanvas]);

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <canvas
        ref={canvasRef}
        aria-label="Real-life mockup preview on notebook, water bottle, and pencil box"
        className="max-h-[260px] w-auto max-w-full rounded-xl border border-zinc-200 shadow-[0_20px_48px_-20px_rgba(24,24,27,0.34)] sm:max-h-[390px] lg:max-h-[500px]"
      />
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="text-[var(--studio-muted)]">
          Mockup shows how Combo Pack sizes look on everyday school gear.
        </span>
        <button
          type="button"
          onClick={onShareCard}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-white px-3 py-1.5 font-bold text-[var(--studio-ink)] shadow-xs transition hover:bg-zinc-50"
        >
          <Share2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
          Download Share Card (WhatsApp)
        </button>
      </div>
    </div>
  );
};
