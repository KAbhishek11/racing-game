"""The outlines of the logo: letters under a pointed roof, all in one drawing plane (y down, 100 to a Blender unit)."""
import math
def P(*v):
    """closed outline: (x,y) or (x,y,r)"""
    return [tuple(p) if len(p)==3 else (p[0],p[1],None) for p in v]
def rnd(poly,R=10):
    """-> list of (in,ctrl,out) corners"""
    n=len(poly);o=[]
    for i in range(n):
        a,b,c=poly[i-1],poly[i],poly[(i+1)%n];r=b[2] if b[2] is not None else R
        d1=math.dist(a[:2],b[:2]);d2=math.dist(c[:2],b[:2]);
        ra=a[2] if a[2] is not None else R;rc=c[2] if c[2] is not None else R
        t1=min(r,d1*r/(r+ra) if r+ra>d1 else r);t2=min(r,d2*r/(r+rc) if r+rc>d2 else r)
        o.append(((b[0]+(a[0]-b[0])*t1/d1,b[1]+(a[1]-b[1])*t1/d1),(b[0],b[1]),(b[0]+(c[0]-b[0])*t2/d2,b[1]+(c[1]-b[1])*t2/d2)))
    return o
K=.62
def xf(cs,f): return [tuple(f(p) for p in c) for c in cs]
def fm(p): return f'{p[0]:.1f}'.rstrip('0').rstrip('.')+' '+f'{p[1]:.1f}'.rstrip('0').rstrip('.')
def path(cs):
    s=''
    for i,(a,b,c) in enumerate(cs):
        c1=(a[0]+(b[0]-a[0])*K,a[1]+(b[1]-a[1])*K);c2=(c[0]+(b[0]-c[0])*K,c[1]+(b[1]-c[1])*K)
        s+=('L' if i else 'M')+fm(a)+('C'+fm(c1)+' '+fm(c2)+' '+fm(c) if math.dist(a,b)>.5 else '')
    return s+'Z'
def flat(cs,n=5):
    o=[]
    for a,b,c in cs:
        if math.dist(a,b)<.5: o.append(b);continue
        c1=(a[0]+(b[0]-a[0])*K,a[1]+(b[1]-a[1])*K);c2=(c[0]+(b[0]-c[0])*K,c[1]+(b[1]-c[1])*K)
        for k in range(n+1):
            t=k/n;u=1-t;o.append(tuple(u**3*a[j]+3*u*u*t*c1[j]+3*u*t*t*c2[j]+t**3*c[j] for j in(0,1)))
    return o
# letters: x,w box, T(x) top line, B bottom, s stem, b bar
def H(x,w,T,B,s,b,m=None,BL=None,TR=None):
    m=m if m is not None else (T(x+w/2)+B)/2; BL=BL or B; TR=TR or T
    return [P((x,T(x)),(x+s,T(x+s)),(x+s,m-b/2,4),(x+w-s,m-b/2,4),(x+w-s,TR(x+w-s)),(x+w,TR(x+w)),(x+w,B),(x+w-s,B),(x+w-s,m+b/2,4),(x+s,m+b/2,4),(x+s,BL),(x,BL))]
def O(x,w,T,B,s,b,r=46):
    return [P((x,T(x),r),(x+w,T(x+w),r),(x+w,B,r),(x,B,r)),P((x+s,T(x+s)+b,12),(x+s,B-b,12),(x+w-s,B-b,12),(x+w-s,T(x+w-s)+b,12))]
def U(x,w,T,B,s,b,r=50):
    return [P((x,T(x)),(x+s,T(x+s)),(x+s,B-b,14),(x+w-s,B-b,14),(x+w-s,T(x+w-s)),(x+w,T(x+w)),(x+w,B,r),(x,B,r))]
def S(x,w,T,B,s,b,r=46,c=0):
    m=(T(x+w/2)+B)/2;h=b/2
    return [P((x,T(x),r),(x+w,T(x+w)),(x+w-c,T(x+w)+b),(x+s,T(x+s)+b,10),(x+s,m-h,10),(x+w,m-h,r),(x+w,B,r),(x,B),(x+c,B-b),(x+w-s,B-b,10),(x+w-s,m+h,10),(x,m+h,r))]
def E(x,w,T,B,s,b,k=0):
    m=(T(x+w/2)+B)/2;h=b/2
    return [P((x,T(x)),(x+w,T(x+w)),(x+w,T(x+w)+b),(x+s,T(x+s)+b,4),(x+s,m-h,4),(x+w-k,m-h),(x+w-k,m+h),(x+s,m+h,4),(x+s,B-b,4),(x+w,B-b),(x+w,B),(x,B))]
def Rr(x,w,T,B,s,b,r=60,q=.6):
    m=T(x)+(B-T(x))*q
    return [P((x,T(x)),(x+w,T(x+w),r),(x+w,m,r*.8),(x+w-s*.42,m+6,8),(x+w,B),(x+w-s*1.08,B),(x+w-s*1.5,m+b*.12,8),(x+s,m+b*.12,4),(x+s,B),(x,B)),P((x+s,T(x)+b,8),(x+s,m-b*.82,8),(x+w-s,m-b*.82,16),(x+w-s,T(x)+b,16))]

LEAN=.15; CX=750
sh=lambda p:(p[0]-(p[1]-850)*LEAN,p[1])
def shape(q,R=10): return [xf(rnd(c,R),sh) for c in q]
# ---- letters
SL=.2; T=lambda x:38+SL*abs(x-CX)
def house(x0,x1,b,s,g=17):
    w=(x1-x0-4*g)/5;p=w+g;X=[x0+i*p for i in range(5)]
    return [H(X[0],w,T,b,s,58),O(X[1],w,T,b,s,56,42),U(X[2],w,T,b,s,62,44),S(X[3],w,T,b,s,52,40,8),E(X[4],w,T,b,s-2,46,16)]
f=lambda y:(lambda x:y)
def rush(x0,x1,t,b,s,h,g=18):
    w=[356,346,348,344];k=(x1-x0-3*g)/sum(w);w=[v*k for v in w];X=[x0];[X.append(X[-1]+v+g) for v in w]
    t=f(t);return [Rr(X[0],w[0],t,b,s,h-6,66,.615),U(X[1],w[1],t,b,s,h+4,64),S(X[2],w[2],t,b,s,h,60,14),H(X[3],w[3],t,b,s,h)]
HO=[shape(q,9) for q in house(18,1482,354,94)]; RU=[shape(q,13) for q in rush(0,1500,384,850,128,102)]
