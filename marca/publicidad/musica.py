"""Arma la banda sonora de un video. Todo sintetizado acá: no usa grabaciones ni muestras de terceros.
uso: python3 musica.py <tema> <segundos> <salida.wav> [cortes separados por coma, en segundos]"""
import sys, wave
import numpy as np

SR = 44100
TEMAS = {  # bpm, estilo, acordes (semitonos desde la2=110 Hz)
    "oro": (120, "house", [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]]),
    "calle": (96, "urbano", [[-2, 2, 5, 8], [-4, 0, 3, 7], [1, 5, 8, 12], [-7, -3, 0, 5]]),
    "taller": (90, "boombap", [[2, 5, 9, 12], [-5, -1, 2, 7], [0, 4, 7, 11], [-3, 0, 4, 7]]),
    "noche": (110, "groove", [[-3, 0, 4, 7], [2, 5, 9, 12], [-1, 2, 5, 9], [-5, -1, 2, 5]]),
}
rng = np.random.default_rng(7)


def hz(n):
    return 110.0 * 2 ** (n / 12)


def env(n, ataque, caida):
    t = np.arange(n) / SR
    return np.minimum(t / ataque, 1) * np.exp(-t / caida)


def pasabajos(x, corte):
    f = np.fft.rfft(x)
    w = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f / (1 + (w / corte) ** 4), len(x))


def pasaaltos(x, corte):
    return x - pasabajos(x, corte)


def bombo(fin=48, largo=.32):
    t = np.arange(int(SR * largo)) / SR
    fase = 2 * np.pi * (fin * t + 110 * .035 * (1 - np.exp(-t / .035)))
    return np.sin(fase) * np.exp(-t / .13) + .25 * np.exp(-t / .004) * rng.standard_normal(len(t)) * .3


def palma():
    n = int(SR * .22)
    r = pasabajos(pasaaltos(rng.standard_normal(n), 900), 6500)
    e = np.exp(-np.arange(n) / SR / .06)
    for d in (.010, .021):
        i = int(d * SR)
        e[i:] += .7 * np.exp(-np.arange(n - i) / SR / .02)
    return r * e * .5


def caja():
    n = int(SR * .2)
    t = np.arange(n) / SR
    return .5 * np.sin(2 * np.pi * 185 * t) * np.exp(-t / .05) + pasaaltos(rng.standard_normal(n), 1500) * np.exp(-t / .06) * .4


def platillo(caida):
    n = int(SR * caida * 5)
    return pasaaltos(rng.standard_normal(n), 7500) * np.exp(-np.arange(n) / SR / caida) * .3


def bajo(f, dur):
    n = int(SR * dur)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t)
    return x * np.minimum(t / .006, 1) * np.minimum((dur - t) / .02, 1) * np.exp(-t / .6)


def tecla(f, dur, brillo=1.6):  # piano eléctrico por FM
    n = int(SR * dur)
    t = np.arange(n) / SR
    m = brillo * np.exp(-t / .25) * np.sin(2 * np.pi * f * 2 * t)
    return np.sin(2 * np.pi * f * t + m) * np.minimum(t / .004, 1) * np.exp(-t / (dur * .45)) * np.minimum((dur - t) / .03, 1)


def soplo(dur=.5):  # acompaña el paso de la hoja dorada
    n = int(SR * dur)
    r = rng.standard_normal(n)
    e = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    return pasabajos(pasaaltos(r, 500), 3800) * e * .22


def armar(tema, seg, cortes):
    bpm, estilo, acordes = TEMAS[tema]
    b = 60 / bpm
    n = int(SR * (seg + 1))
    L, R = np.zeros(n), np.zeros(n)
    duck = np.ones(n)

    def poner(x, t, g=1.0, pan=0.0):
        i = int(t * SR)
        if i >= n or i < 0:
            return
        x = x[: n - i]
        L[i:i + len(x)] += x * g * (1 - max(pan, 0))
        R[i:i + len(x)] += x * g * (1 + min(pan, 0))

    K, C, S, H, O = bombo(), palma(), caja(), platillo(.025), platillo(.09)
    fin = seg - 2 * b  # el cierre queda con el acorde solo
    golpes = []
    for c in range(int(seg / (4 * b)) + 1):
        t0, ac = c * 4 * b, acordes[c % 4]
        final = t0 >= fin - .01
        # acordes
        if estilo == "house":
            ritmo = [(0, .9), (1.5, .6), (2.5, .9)]
        elif estilo == "urbano":
            ritmo = [(0, 1.4), (1.5, 1.2), (3, .9)]
        elif estilo == "boombap":
            ritmo = [(0, 2.4), (2.5, 1.4)]
        else:
            ritmo = [(0, .7), (.75, .5), (2, .7), (2.75, 1.1)]
        for k, (p, d) in enumerate(ritmo):
            if t0 + p * b > seg - .3:
                continue
            for j, s in enumerate(ac):
                poner(tecla(hz(s + 12), d * b * 1.6, 1.3 if estilo != "house" else 2.0), t0 + p * b + j * .006, .085, (-.35, .25, -.15, .4)[j])
        # melodía corta, cada dos compases
        if c % 2 == 1:
            for p, j in ((.5, 2), (1, 3), (1.75, 1), (3, 2)):
                if t0 + p * b < seg - .3:
                    poner(tecla(hz(ac[j] + 24), b * 1.2, .8), t0 + p * b, .06, .3)
        raiz = ac[0] - 12
        for q in range(16):
            t = t0 + q * b / 4
            if t >= fin:
                break
            swing = .0
            if estilo == "house":
                if q % 4 == 0: golpes.append(t)
                if q in (4, 12): poner(C, t, .42)
                if q % 4 == 2: poner(O, t, .5, .2); poner(bajo(hz(raiz), b * .45), t, .34)
                if q % 2: poner(H, t, .28, -.2)
                if q in (7, 15): poner(bajo(hz(raiz + 12), b * .2), t, .2)
            elif estilo == "urbano":
                if q in (0, 4, 8, 12): golpes.append(t)
                if q in (3, 6, 11, 14): poner(S, t, .42)
                if q % 2 == 0: poner(H, t, .32, .2)
                if q in (0, 3, 8, 11): poner(bajo(hz(raiz), b * .7), t, .38)
            elif estilo == "boombap":
                swing = .035 if q % 2 else 0
                if q in (0, 7, 10): golpes.append(t + swing)
                if q in (4, 12): poner(S, t, .55)
                if q % 2 == 0: poner(H, t + (.03 if q % 4 == 2 else 0), .34, -.15)
                if q in (0, 7, 10): poner(bajo(hz(raiz), b * .8), t + swing, .4)
            else:
                if q in (0, 6, 8, 13): golpes.append(t)
                if q in (4, 12): poner(C, t, .36); poner(S, t, .2)
                poner(H, t, .3 if q % 2 == 0 else .16, .15 if q % 4 else -.15)
                if q in (0, 3, 6, 10, 13): poner(bajo(hz(raiz + (12 if q == 10 else 0)), b * .4), t, .36)
    nd = int(SR * .2)
    curva = 1 - .55 * np.exp(-np.arange(nd) / SR / .07)
    for t in golpes:
        i = int(t * SR)
        m = min(nd, n - i)
        duck[i:i + m] = np.minimum(duck[i:i + m], curva[:m])
    L *= duck; R *= duck
    for t in golpes:
        poner(K, t, .85)
    for t in cortes:
        poner(soplo(), t - .27, 1.0)
    # sala corta
    for d, g in ((.031, .16), (.047, .12), (.083, .09)):
        i = int(d * SR)
        l0 = L.copy()
        L[i:] += g * R[:-i]; R[i:] += g * l0[:-i]
    x = np.stack([L, R], 1)[: int(SR * seg)]
    m = int(SR * .5)
    x[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.3
    x = np.tanh(x / np.percentile(np.abs(x), 99.7) * .8)
    return (x * .82 * 32767).astype("<i2")


if __name__ == "__main__":
    tema, seg, sal = sys.argv[1], float(sys.argv[2]), sys.argv[3]
    cortes = [float(c) for c in sys.argv[4].split(",")] if len(sys.argv) > 4 and sys.argv[4] else []
    with wave.open(sal, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(armar(tema, seg, cortes).tobytes())
