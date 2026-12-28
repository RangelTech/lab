"""Gera os vídeos e os dados de pose do /shape/.
Para cada clipe: YOLO11-pose quadro a quadro (pessoa principal), recorte 4:5 em volta dela, H.264 para a web
e um JSON com os 17 pontos por quadro + repetições com nota (ângulo, profundidade, velocidade, alinhamento).
Uso: python tools/shape_pose.py <pasta_dos_brutos> <site/shape/media>
"""
import json, math, os, subprocess, sys
import numpy as np
import cv2
from ultralytics import YOLO

BRUTOS, SAIDA = sys.argv[1], sys.argv[2]
os.makedirs(SAIDA, exist_ok=True)
CLIPES = [
    {'id': 'agachamento', 'src': 'm21273.mp4', 'tipo': 'agachamento', 'lado': True, 'ini': 0.0, 'fim': 15.7},
    {'id': 'flexao', 'src': 'm32320.mp4', 'tipo': 'flexao', 'lado': True, 'ini': 0.0, 'fim': 19.5},
    {'id': 'goblet', 'src': 'm52106.mp4', 'tipo': 'agachamento', 'lado': False, 'ini': 0.0, 'fim': 12.2},
    {'id': 'salto', 'src': 's24880.mp4', 'tipo': 'salto', 'lado': True, 'ini': 0.0, 'fim': 13.7},
]
SO = sys.argv[3].split(',') if len(sys.argv) > 3 else None
CLIPES = [c for c in CLIPES if not SO or c['id'] in SO]
modelo = YOLO('yolo11m-pose.pt')
# COCO: 5/6 ombros, 7/8 cotovelos, 9/10 punhos, 11/12 quadris, 13/14 joelhos, 15/16 tornozelos


def ang(a, b, c):
    v1, v2 = a - b, c - b
    d = np.linalg.norm(v1) * np.linalg.norm(v2) or 1
    return math.degrees(math.acos(max(-1, min(1, float(v1 @ v2) / d))))


def suave(x, k=5):
    x = np.asarray(x, float)
    if len(x) < k: return x
    p = np.pad(x, (k // 2, k // 2), mode='edge')
    return np.convolve(p, np.ones(k) / k, mode='valid')


def salvar_salto(c, K, Kn, fps):
    # quadril (média 11/12) e pés (média tornozelos) em pixels; altura do corpo de pé = escala (1,68 m)
    quad = (K[:, 11, 1] + K[:, 12, 1]) / 2
    pe = (K[:, 15, 1] + K[:, 16, 1]) / 2
    nariz = K[:, 0, 1]
    q = suave(quad, 3); p = suave(pe, 3)
    corpo = np.percentile(pe - nariz, 90) * 1.08
    cm_px = 168 / corpo
    # chão: nível mais baixo do pé (maior y) em janela; voo = pé sobe mais de 6% do corpo acima do apoio anterior
    saltos = []
    i = 1
    N = len(p)
    while i < N - 1:
        base = np.max(p[max(0, i - 8):i + 1])
        if base - p[i] > 0.06 * corpo:
            ini = i
            while ini > 0 and base - p[ini - 1] > 0.015 * corpo: ini -= 1
            fim = i
            pico = i
            while fim < N - 1:
                if q[fim] < q[pico]: pico = fim
                if fim > pico + 2 and abs(p[fim] - p[fim - 1]) < 0.004 * corpo: break
                fim += 1
            alt = (np.median(q[max(0, ini - 6):ini + 1]) - q[pico]) * cm_px
            voo = (fim - ini) / fps
            j = 13 if K[fim, 13, 2] >= K[fim, 14, 2] else 14
            qq, tt = (11, 15) if j == 13 else (12, 16)
            amort = min(ang(K[k, qq, :2], K[k, j, :2], K[k, tt, :2]) for k in range(fim, min(N, fim + 8)))
            caixa = (base - p[fim]) * cm_px
            saltos.append({'i0': int(ini), 'ip': int(pico), 'i1': int(fim), 't0': round(ini / fps, 2), 'tp': round(pico / fps, 2),
                           't1': round(fim / fps, 2), 'altura_quadril_cm': round(float(alt), 1), 'voo_s': round(voo, 2),
                           'caixa_cm': round(float(caixa), 1), 'amortecimento': round(float(amort), 1)})
            i = fim + 10
        else:
            i += 1
    dados = {'id': c['id'], 'tipo': 'salto', 'lado': True, 'fps': fps, 'quadros': len(Kn), 'cm_px': round(float(cm_px), 4),
             'pontos': [[[round(float(p_[0]), 4), round(float(p_[1]), 4), round(float(p_[2]), 2)] for p_ in k] for k in Kn],
             'quadril': [round(float(v), 1) for v in q], 'saltos': saltos}
    json.dump(dados, open(os.path.join(SAIDA, c['id'] + '.json'), 'w'), separators=(',', ':'))
    print(c['id'], 'saltos', [(s_['t0'], s_['altura_quadril_cm'], s_['caixa_cm'], s_['amortecimento']) for s_ in saltos])


for c in CLIPES:
    src = os.path.join(BRUTOS, c['src'])
    cap = cv2.VideoCapture(src)
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    W, H = int(cap.get(3)), int(cap.get(4))
    kps = []
    n = 0
    while True:
        ok, f = cap.read()
        if not ok: break
        t = n / fps
        n += 1
        if t < c['ini'] or t > c['fim']: continue
        r = modelo(f, verbose=False, conf=0.3)[0]
        if r.keypoints is None or len(r.boxes) == 0:
            kps.append(None); continue
        areas = (r.boxes.xywh[:, 2] * r.boxes.xywh[:, 3]).cpu().numpy()
        i = int(areas.argmax())
        xy = r.keypoints.xy[i].cpu().numpy()
        cf = r.keypoints.conf[i].cpu().numpy() if r.keypoints.conf is not None else np.ones(17)
        kps.append(np.concatenate([xy, cf[:, None]], 1))
    cap.release()
    # preenche quadros sem detecção com o anterior
    ult = next(k for k in kps if k is not None)
    for i, k in enumerate(kps):
        if k is None: kps[i] = ult
        else: ult = k
    K = np.stack(kps)  # (N,17,3)
    # recorte 4:5 com a altura inteira, centrado no quadril (mediana)
    cw = int(round(H * 4 / 5 / 2) * 2)
    cx = float(np.median((K[:, 11, 0] + K[:, 12, 0]) / 2))
    x0 = int(max(0, min(W - cw, cx - cw / 2)))
    dst = os.path.join(SAIDA, c['id'] + '.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(c['ini']), '-to', str(c['fim']), '-i', src,
                    '-vf', f'crop={cw}:{H}:{x0}:0,scale=576:720', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25',
                    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dst], check=True)
    # pontos normalizados no recorte
    Kn = K.copy()
    Kn[:, :, 0] = (K[:, :, 0] - x0) / cw
    Kn[:, :, 1] = K[:, :, 1] / H

    # lado com mais confiança
    if c['tipo'] == 'salto':
        salvar_salto(c, K, Kn, fps)
        continue
    if c['tipo'] == 'agachamento':
        esq = K[:, [11, 13, 15], 2].mean()
        dirc = K[:, [12, 14, 16], 2].mean()
        q, j, t_ = (11, 13, 15) if esq >= dirc else (12, 14, 16)
        o = 5 if q == 11 else 6
        a = suave([ang(K[i, q, :2], K[i, j, :2], K[i, t_, :2]) for i in range(len(K))])
        desce, sobe = 125, 150
    else:
        esq = K[:, [5, 7, 9], 2].mean()
        dirc = K[:, [6, 8, 10], 2].mean()
        o, j, t_ = (5, 7, 9) if esq >= dirc else (6, 8, 10)
        q = 11 if o == 5 else 12
        a = suave([ang(K[i, o, :2], K[i, j, :2], K[i, t_, :2]) for i in range(len(K))])
        desce, sobe = 110, 145
    reps, emb, ini = [], False, 0
    for i in range(1, len(a)):
        if not emb and a[i] < desce:
            emb = True
            ini = i
            while ini > 0 and a[ini - 1] > a[ini] and a[ini - 1] < sobe + 15: ini -= 1
        elif emb and a[i] > sobe:
            emb = False
            seg = a[ini:i + 1]
            fundo = ini + int(np.argmin(seg))
            reps.append({'i0': ini, 'ib': fundo, 'i1': i})
    out_reps = []
    for r in reps:
        i0, ib, i1 = r['i0'], r['ib'], r['i1']
        minimo = float(a[ib])
        subida = (i1 - ib) / fps
        nota, obs = 10.0, []
        if c['tipo'] == 'agachamento':
            if minimo > 100:
                nota -= min(3, (minimo - 100) / 6); obs.append('faltou profundidade')
            tronco = max(abs(math.degrees(math.atan2(K[k, o, 0] - K[k, q, 0], K[k, q, 1] - K[k, o, 1]))) for k in range(i0, i1 + 1))
            if c['lado'] and tronco > 48:
                nota -= min(2, (tronco - 48) / 8); obs.append('tronco inclinado demais')
            if not c['lado']:
                jd = abs(K[ib, 13, 0] - K[ib, 14, 0]); td = abs(K[ib, 15, 0] - K[ib, 16, 0]) or 1
                razao = jd / td
                if razao < 0.9:
                    nota -= min(2.5, (0.9 - razao) * 8); obs.append('joelho entrando')
                r['joelhos'] = round(float(razao), 2)
            r['tronco'] = round(float(tronco), 1)
        else:
            linha = min(ang(K[k, o, :2], K[k, q, :2], K[k, 15 if q == 11 else 16, :2]) for k in range(i0, i1 + 1))
            if linha < 160:
                nota -= min(2.5, (160 - linha) / 5); obs.append('quadril caindo')
            if minimo > 95:
                nota -= min(2.5, (minimo - 95) / 6); obs.append('desceu pouco')
            r['linha'] = round(float(linha), 1)
        out_reps.append({**r, 't0': round(i0 / fps, 2), 'tb': round(ib / fps, 2), 't1': round(i1 / fps, 2),
                         'minimo': round(minimo, 1), 'subida': round(subida, 2), 'nota': round(max(4.0, nota), 1), 'obs': obs or ['boa execução']})
    if len(out_reps) >= 2:
        perda = (out_reps[-1]['subida'] - out_reps[0]['subida']) / out_reps[0]['subida']
    else:
        perda = 0
    dados = {
        'id': c['id'], 'tipo': c['tipo'], 'lado': c['lado'], 'fps': fps, 'quadros': len(Kn),
        'articulacao': {'a': [q, j, t_] if c['tipo'] == 'agachamento' else [o, j, t_]},
        'angulo': [round(float(v), 1) for v in a],
        'pontos': [[[round(float(p[0]), 4), round(float(p[1]), 4), round(float(p[2]), 2)] for p in k] for k in Kn],
        'reps': out_reps, 'perda_velocidade': round(float(perda), 3),
    }
    json.dump(dados, open(os.path.join(SAIDA, c['id'] + '.json'), 'w'), separators=(',', ':'))
    print(c['id'], 'quadros', len(Kn), 'reps', len(out_reps), [(r['minimo'], r['nota'], r['subida']) for r in out_reps], 'perda', round(perda, 3))
