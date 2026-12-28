"""Cuts the two fonts (Google Fonts, OFL) down to the letters the game uses.
Usage: python3 tools/fonts.py <folder with KaiseiTokumin-ExtraBold.ttf, ZenMaruGothic-Medium.ttf, ZenMaruGothic-Bold.ttf>"""
import subprocess, sys
for f in ('KaiseiTokumin-ExtraBold', 'ZenMaruGothic-Medium', 'ZenMaruGothic-Bold'):
    subprocess.run(['pyftsubset', f'{sys.argv[1]}/{f}.ttf', '--unicodes=U+0020-007E,U+00B7,U+00D7,U+2013,U+2018-201D,U+2026', '--flavor=woff2',
                    '--layout-features=kern,liga,palt', f'--output-file=game/assets/fonts/{f}.woff2'], check=True)
