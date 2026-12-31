import sys, glob
from PIL import Image
fs=sorted(glob.glob('build/stills/*.jpg'))
if len(sys.argv)>1: fs=[f'build/stills/{float(a):05.2f}.jpg' for a in sys.argv[1:]]
cols=min(4,len(fs)); rows=(len(fs)+cols-1)//cols
s=Image.new('RGB',(405*cols,720*rows))
for i,f in enumerate(fs): s.paste(Image.open(f).resize((405,720)),(405*(i%cols),720*(i//cols)))
s.save('build/sheet.jpg',quality=88)
