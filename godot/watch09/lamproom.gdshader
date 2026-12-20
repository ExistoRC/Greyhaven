shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform float evening=1.0;
varying vec3 xyz;
varying vec3 n;
varying flat vec3 dye;
varying flat float k;
varying vec2 local;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.13,72.51)))*1038.418);}
float noise(vec2 p){
 vec2 f=fract(p); f=f*f*(3.-2.*f);
 vec2 a=floor(p);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),f.x),f.y);
}
void vertex(){
 xyz=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-vec3(0.,550.,0.);
 n=normalize(MODEL_NORMAL_MATRIX*NORMAL);
 dye=COLOR.rgb;
 k=round(INSTANCE_CUSTOM.x*16.);
 local=VERTEX.xy+vec2(.5);
}
void fragment(){
 vec2 uv=abs(n.y)>.65?xyz.xz:(abs(n.x)>.65?xyz.zy:xyz.xy);
 vec3 c=mix(dye,sqrt(max(dye,vec3(0.))),.28);
 float r=.83;
 if(k==1. || k==4. || k==10.){
  vec2 st=k==4.?uv.yx:uv;
  float a=st.y+.035*noise(st*4.)+.012*noise(st*9.);
  float grain=noise(vec2(st.x*2.,a*86.));
  c*=.69+.45*grain+.11*sin(a*152.+grain*4.);
  r=.51+.25*grain;
 }else if(k==2.){
  vec2 f=fract(uv*vec2(3.8,2.8));
  float shape=abs(f.x-.5)+abs(f.y-.5)*.71;
  float line=1.-smoothstep(.011,.022,abs(shape-.27));
  float dot1=1.-smoothstep(.04,.09,shape);
  c*=.9+.21*noise(uv*27.);
  c+=vec3(.042,.036,.014)*(line+dot1);
 }else if(k==3.){
  c*=.9+.21*hash(floor(uv*210.))+.09*noise(uv*4.);
 }else if(k==7.){
  METALLIC=.58; r=.32;
  c*=.85+.23*noise(uv*12.);
 }else if(k==8.){
  vec2 st=xyz.xy;
  vec3 sky=mix(vec3(.35,.56,.58),vec3(.016,.063,.11),evening);
  vec3 sea=mix(vec3(.085,.235,.25),vec3(.011,.044,.07),evening);
  float horizon=1.67;
  if(st.y>horizon){
   sky+=vec3(.18,.22,.21)*exp(-1.5*(st.y-horizon))*(1.-.67*evening);
   sky*=.84+.26*noise(st*vec2(.63,2.76));
   EMISSION=sky;
  }else{
   float wave=noise(st*vec2(5.,114.));
   EMISSION=sea*(.5+wave)+vec3(.75,.43,.16)*smoothstep(.61,.81,wave)*exp(-2.7*abs(st.x+1.7));
  }
  c=vec3(0);
 }else if(k==9.){
  EMISSION=dye*1.45;
  c*=.19;
 }else if(k==11.){
  EMISSION=c*(.82+.28*sin(TIME*3.8+xyz.x*11.));
 }else if(k==12.){
  EMISSION=c*(.41-.22*evening);
 }else if(k==13.){
  vec2 p=local;
  float drift=TIME*1.25;
  float crosswind=(noise(vec2(p.x*3.,p.y*3.-drift))-.5)*.22;
  float t=p.x+crosswind*p.y;
  float heat=noise(vec2(t*8.,p.y*2.2-drift))*.68
           +noise(vec2(t*15.,p.y*4.1-drift*1.64))*.32;
  float core=heat+.3-p.y*.93-1.2*pow(abs(p.x-.5)*1.95,3.);
  if(core<.05)discard;
  vec3 col=mix(vec3(.45,.054,.01),vec3(1.,.35,.026),smoothstep(.05,.34,core));
  EMISSION=mix(col,vec3(1.6,.91,.24),smoothstep(.35,.74,core));
  c=vec3(0.);
 }
 float wall=clamp((4.59-abs(xyz.x))*1.8,0.,1.);
 float floor_ao=clamp(xyz.y*2.6,0.,1.);
 float skirting=clamp((xyz.z+3.62)*1.8,0.,1.);
 c*=.59+.41*wall*max(floor_ao,skirting);
 ALBEDO=c;
 ROUGHNESS=r;
}
