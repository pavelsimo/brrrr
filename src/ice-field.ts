// Shared by intact chutes and the cache cells that fracture on contact.
export const fractures = ` uniform sampler2D crystals;
 float speck(vec2 p){return texture2D(crystals,p/256.).r;}
 float floe(vec2 p){
   return .44*speck(p)+.31*speck(p*2.7)+.16*speck(p*6.2)+.09*speck(p*17.);
 }
 vec2 fracture(vec2 p){
   vec2 f=fract(p),cell=floor(p);
   float a=9.,b=9.,seed=0.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     vec2 o=vec2(i,j);
     vec2 q=cell+o;
     vec3 h=fract(q.xyx*vec3(.1031,.1030,.0973));
     h+=dot(h,h.yzx+33.33);
     vec2 k=fract((h.xx+h.yz)*h.zy);
     vec2 d=o+k-f;
     float r=dot(d,d);
     if(r<a){b=a;a=r;seed=k.x;}else b=min(b,r);
   }
   return vec2(sqrt(b)-sqrt(a),seed);
 }
`
