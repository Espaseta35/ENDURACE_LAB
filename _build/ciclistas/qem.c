// Simplificar mallas (Garland-Heckbert, escrito para este proyecto). cc -O3 -shared -o qem.dylib qem.c
#include <stdlib.h>
#include <string.h>
#include <math.h>
typedef struct { double c; int a, b, va, vb; double p[3]; } E;
static __thread double (*Q)[10]; static __thread double (*P)[3]; static __thread int *ver, *mue; static __thread E *H; static __thread int nh, capH;
static __thread int **inc; static __thread int *ninc, *cinc;
static void suma(double *q, double a, double b, double c, double d, double w) { q[0]+=w*a*a;q[1]+=w*a*b;q[2]+=w*a*c;q[3]+=w*a*d;q[4]+=w*b*b;q[5]+=w*b*c;q[6]+=w*b*d;q[7]+=w*c*c;q[8]+=w*c*d;q[9]+=w*d*d; }
static double err(const double *q, const double *v) { double x=v[0],y=v[1],z=v[2]; return q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9]; }
static void sube(int i){ while(i>0){int p=(i-1)/2; if(H[p].c<=H[i].c)break; E t=H[p];H[p]=H[i];H[i]=t;i=p;} }
static void baja(int i){ for(;;){int l=2*i+1,r=l+1,m=i; if(l<nh&&H[l].c<H[m].c)m=l; if(r<nh&&H[r].c<H[m].c)m=r; if(m==i)break; E t=H[m];H[m]=H[i];H[i]=t;i=m;} }
static void mete(int a,int b){ double q[10]; for(int k=0;k<10;k++)q[k]=Q[a][k]+Q[b][k]; E e; e.a=a;e.b=b;e.va=ver[a];e.vb=ver[b];
  double A=q[0],B=q[1],C=q[2],D=q[4],F=q[5],G=q[7],x=-q[3],y=-q[6],z=-q[8]; double det=A*(D*G-F*F)-B*(B*G-F*C)+C*(B*F-D*C); int ok=0;
  double mx[3]; for(int k=0;k<3;k++)mx[k]=(P[a][k]+P[b][k])/2; double L=0; for(int k=0;k<3;k++){double d=P[a][k]-P[b][k];L+=d*d;}
  if(fabs(det)>1e-14){ double v[3]={(x*(D*G-F*F)-B*(y*G-F*z)+C*(y*F-D*z))/det,(A*(y*G-z*F)-x*(B*G-F*C)+C*(B*z-y*C))/det,(A*(D*z-F*y)-B*(B*z-y*C)+x*(B*F-D*C))/det}; double d=0; for(int k=0;k<3;k++)d+=(v[k]-mx[k])*(v[k]-mx[k]); if(d<L*2.0){memcpy(e.p,v,sizeof v);ok=1;} }
  if(!ok){ double e0=err(q,P[a]),e1=err(q,P[b]),em=err(q,mx); double *s=e0<e1?(e0<em?P[a]:mx):(e1<em?P[b]:mx); memcpy(e.p,s,3*sizeof(double)); }
  e.c=err(q,e.p)+1e-9*L; if(nh==capH){capH*=2;H=realloc(H,capH*sizeof(E));} H[nh]=e; sube(nh++); }
static void anade(int v,int f){ if(ninc[v]==cinc[v]){cinc[v]=cinc[v]?cinc[v]*2:8;inc[v]=realloc(inc[v],cinc[v]*sizeof(int));} inc[v][ninc[v]++]=f; }
static void nrm(const double *a,const double *b,const double *c,double *n){ double u[3],w[3]; for(int k=0;k<3;k++){u[k]=b[k]-a[k];w[k]=c[k]-a[k];} n[0]=u[1]*w[2]-u[2]*w[1];n[1]=u[2]*w[0]-u[0]*w[2];n[2]=u[0]*w[1]-u[1]*w[0]; }
// peso: importancia de cada vértice (más = se conserva mejor). zona: los bordes entre zonas se respetan
int simplifica(int nv,double *V,int nf,int *F,int meta,const double *peso,const int *zona,double borde){
  Q=calloc(nv,sizeof *Q);P=(double(*)[3])V;ver=calloc(nv,4);mue=calloc(nf,4);inc=calloc(nv,sizeof(int*));ninc=calloc(nv,4);cinc=calloc(nv,4);capH=nf*4+64;H=malloc(capH*sizeof(E));nh=0; int vivas=nf;
  for(int f=0;f<nf;f++){int *t=F+3*f; double n[3];nrm(P[t[0]],P[t[1]],P[t[2]],n);double l=sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]); if(l>1e-16){for(int k=0;k<3;k++)n[k]/=l; double d=-(n[0]*P[t[0]][0]+n[1]*P[t[0]][1]+n[2]*P[t[0]][2]); for(int k=0;k<3;k++)suma(Q[t[k]],n[0],n[1],n[2],d,l*.5*(peso?peso[t[k]]:1));} for(int k=0;k<3;k++)anade(t[k],f);}
  // bordes abiertos y bordes entre zonas
  for(int f=0;f<nf;f++)for(int k=0;k<3;k++){int a=F[3*f+k],b=F[3*f+(k+1)%3];int c=0,otra=0;for(int i=0;i<ninc[a];i++){int g=inc[a][i];int *t=F+3*g;if(t[0]==b||t[1]==b||t[2]==b){c++; if(zona&&g!=f&&zona[g]!=zona[f])otra=1;}} if(c==1||otra){double n[3],e[3],m[3];nrm(P[F[3*f]],P[F[3*f+1]],P[F[3*f+2]],n);for(int j=0;j<3;j++)e[j]=P[b][j]-P[a][j];m[0]=e[1]*n[2]-e[2]*n[1];m[1]=e[2]*n[0]-e[0]*n[2];m[2]=e[0]*n[1]-e[1]*n[0];double l=sqrt(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]),L=e[0]*e[0]+e[1]*e[1]+e[2]*e[2];if(l>1e-16){for(int j=0;j<3;j++)m[j]/=l;double d=-(m[0]*P[a][0]+m[1]*P[a][1]+m[2]*P[a][2]);suma(Q[a],m[0],m[1],m[2],d,L*borde);suma(Q[b],m[0],m[1],m[2],d,L*borde);}}}
  for(int f=0;f<nf;f++)for(int k=0;k<3;k++){int a=F[3*f+k],b=F[3*f+(k+1)%3];if(a<b)mete(a,b);else{int c=0;for(int i=0;i<ninc[a];i++){int *t=F+3*inc[a][i];if(t[0]==b||t[1]==b||t[2]==b)c++;}if(c==1)mete(a,b);}}
  int *marca=calloc(nv,4);int sello=0;
  while(vivas>meta&&nh>0){ E e=H[0];H[0]=H[--nh];baja(0); int a=e.a,b=e.b; if(e.va!=ver[a]||e.vb!=ver[b]||ver[a]<0||ver[b]<0)continue;
    // vecinos comunes: como mucho 2 (que la malla siga siendo una superficie)
    sello++;int com=0,car=0;for(int i=0;i<ninc[a];i++){int f=inc[a][i];if(mue[f])continue;for(int k=0;k<3;k++)marca[F[3*f+k]]=sello;} for(int i=0;i<ninc[b];i++){int f=inc[b][i];if(mue[f])continue;int *t=F+3*f;int tiene=0;for(int k=0;k<3;k++){int v=t[k];if(v==a)tiene=1;if(v!=a&&v!=b&&marca[v]==sello){com++;marca[v]=0;}}car+=tiene;}
    if(com>car)continue;
    // que ninguna cara se dé la vuelta
    int mal=0;for(int s=0;s<2&&!mal;s++){int v=s?b:a,o=s?a:b;for(int i=0;i<ninc[v];i++){int f=inc[v][i];if(mue[f])continue;int *t=F+3*f;if(t[0]==o||t[1]==o||t[2]==o)continue;double n0[3],n1[3];nrm(P[t[0]],P[t[1]],P[t[2]],n0);const double *q[3];for(int k=0;k<3;k++)q[k]=t[k]==v?e.p:P[t[k]];nrm(q[0],q[1],q[2],n1);double d=n0[0]*n1[0]+n0[1]*n1[1]+n0[2]*n1[2],l0=sqrt(n0[0]*n0[0]+n0[1]*n0[1]+n0[2]*n0[2]),l1=sqrt(n1[0]*n1[0]+n1[1]*n1[1]+n1[2]*n1[2]);if(d<.25*l0*l1||l1<1e-13){mal=1;break;}}}
    if(mal)continue;
    memcpy(P[a],e.p,3*sizeof(double));for(int k=0;k<10;k++)Q[a][k]+=Q[b][k];ver[b]=-1;ver[a]++;
    for(int i=0;i<ninc[b];i++){int f=inc[b][i];if(mue[f])continue;int *t=F+3*f;if(t[0]==a||t[1]==a||t[2]==a){mue[f]=1;vivas--;}else{for(int k=0;k<3;k++)if(t[k]==b)t[k]=a;anade(a,f);}}
    int j=0;for(int i=0;i<ninc[a];i++)if(!mue[inc[a][i]])inc[a][j++]=inc[a][i];ninc[a]=j;
    sello++;marca[a]=sello;for(int i=0;i<ninc[a];i++){int *t=F+3*inc[a][i];for(int k=0;k<3;k++)if(marca[t[k]]!=sello){marca[t[k]]=sello;mete(a,t[k]);}}
  }
  int m=0;for(int f=0;f<nf;f++)if(!mue[f]){F[3*m]=F[3*f];F[3*m+1]=F[3*f+1];F[3*m+2]=F[3*f+2];mue[m]=0; if(m!=f)mue[f]=1; ((int*)marca)[0]=0; m++;}
  for(int v=0;v<nv;v++)free(inc[v]);free(inc);free(ninc);free(cinc);free(Q);free(ver);free(mue);free(H);free(marca);return m;}
