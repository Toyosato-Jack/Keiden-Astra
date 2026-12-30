"""Render the last-chance cue from the game's two original recordings.
Run beside g1.mp3 and requiem.mp3 with numpy, scipy and ffmpeg installed.
The number of samples matches G1 so the title still cuts to the countdown.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parent
SR = 44100
FF = ['ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error']


def decode(name):
    data = subprocess.check_output(FF + ['-i', str(ROOT/name), '-ar', str(SR),
                                         '-ac', '2', '-f', 'f32le', '-'])
    return np.frombuffer(data, '<f4').reshape(-1, 2)


def filter_band(signal, low, high):
    f = butter(2, [low, high], btype='bandpass', fs=SR, output='sos')
    return sosfilt(f, signal, axis=0)


def read(track, time):
    index = np.arange(len(track))
    return np.stack([np.interp(time*SR, index, ch, left=0, right=0)
                     for ch in track.T], axis=1)


def ramp(x):
    a = np.clip(x, 0, 1)
    return (a*a*(3-2*a))[:, None]


def echo(x, seconds):
    n = round(SR*seconds)
    return np.pad(x[:-n, ::-1], ((n, 0), (0, 0)))


def render():
    brass, piano = decode('g1.mp3'), decode('requiem.mp3')
    t = np.arange(len(brass))/SR
    # A slow, unstable transport. The two channels lose synchronisation.
    flutter = .0019*np.sin(2*np.pi*t*1.63) + .00032*np.sin(2*np.pi*t*6.8)
    rate = np.interp(t, [0, .45, 1.6, 3, 5.3, 6.63, 8, 8.8, 9.82, 10.4, 10.77, 11.54],
                        [.82, .665, .64, .60, .46, .63, .68, .53, .29, .87, .68, .045])
    pos = np.cumsum(rate)/SR + flutter
    horn = read(brass, pos)
    horn[:, 1] = read(brass, pos*.996)[:, 1]
    horn = filter_band(horn, 49, 3050)
    bed = filter_band(read(piano, 9.65 - .796*t + flutter), 89, 5100)
    bass = filter_band(read(brass, .316*t+flutter), 36, 171)
    # Sample freezes get shorter and closer together until the final dropout.
    broken = horn.copy()
    for start, length, step, at, speed in [
        (1.54, .450, .150, .81, .79), (3.08, .464, .116, 1.86, -.68),
        (4.73, .850, .170, 2.83, .48), (5.58, .368, .046, 2.90, 1.03),
        (7.07, .488, .122, 3.81, -.74), (8.39, .770, .110, 4.82, .56),
        (9.16, .480, .060, 4.82, -.93), (9.64, .300, .030, 4.84, .72),
    ]:
        sl = slice(round(start*SR), round((start+length)*SR))
        u = t[sl] - start
        phase = u % step
        win = ramp(phase/.003)*ramp((step-phase)/(.22*step))
        edge = ramp(u/.012)*ramp((length-u)/.018)
        repeat = read(brass, at + np.floor(phase*7800)/7800*speed)
        broken[sl] = (1-edge)*horn[sl]+edge*win*np.round(repeat*28)/24
    # The last chord emerges from silence, then the whole transport stops.
    chord = filter_band(read(brass, 9.4 + .73*(t-10.26) -
                             .32*np.maximum(0,t-10.65)**2), 46, 2600)
    hit = ramp((t-10.26)/.014)*ramp((11.68-t)/.71)
    source = .78*broken + .51*bed + .61*bass + .54*hit*chord
    source *= 1 - ramp((t-9.91)/.06)*ramp((10.26-t)/.012)
    tail = np.zeros_like(source)
    for delay, level in [(.081, .135), (.163, -.098), (.311, .17),
                         (.462, .099), (.691, -.088), (.837, .048)]:
        tail += level*echo(source, delay)
    out = filter_band(source + tail, 35, 7900)
    out = np.tanh(out*1.26)*.689*ramp(t/.009)*ramp((t[-1]-t)/.94)
    if not np.all(np.isfinite(out)) or out.shape != brass.shape:
        raise ValueError('Invalid audio')
    subprocess.run(FF + ['-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
                         '-c:a','libmp3lame','-b:a','192k','-metadata','title=終電ノイズ',
                         str(ROOT/'last-fanfare.mp3')], input=out.astype('<f4').tobytes(), check=True)
    if len(decode('last-fanfare.mp3')) != len(brass):
        raise ValueError('Countdown mismatch')


if __name__ == '__main__':
    render()
