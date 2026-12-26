shader_type sky;
// Layers of low sea cloud. EYEDIR is world-oriented and continuous at the zenith.
uniform vec3 haze : source_color = vec3(.78,.82,.83);
uniform vec3 ceiling : source_color = vec3(.18,.35,.45);
uniform vec3 light_axis=vec3(-.49,.48,.73);
uniform float dark=0.;
uniform float copper=0.;
float hash21(vec2 p){
	vec3 v=fract(p.xyx*vec3(.1291,.1039,.0971));
	v+=dot(v,v.yzx+33.33);
	return fract((v.x+v.z)*v.y);
}
float grain(vec2 p){
	vec2 q=floor(p),f=fract(p);
	f=f*f*(3.-2.*f);
	return mix(mix(hash21(q),hash21(q+vec2(1.,0.)),f.x),mix(hash21(q+vec2(0.,1.)),hash21(q+vec2(1.)),f.x),f.y);
}
float bank(vec2 p){
	float sum=0.;
	float power=.52;
	for(int i=0;i<5;i++){
		sum+=power*grain(p);
		p=mat2(vec2(1.52,1.24),vec2(-1.24,1.52))*p+vec2(3.1,9.6);
		power*=.515;
	}
	return sum;
}
void sky(){
	vec3 d=normalize(EYEDIR);
	float h=clamp(d.y,0.,1.);
	vec2 uv=d.xz*vec2(1.28,2.36)/(h+.108);
	float light=clamp(dot(d,normalize(light_axis)),0.,1.);
	float n=bank(uv+.73);
	float cover=smoothstep(.285,.72,n+.06*grain(uv*19.));
	float st=clamp(sqrt(h*1.9),0.,1.);
	vec3 sky_col=mix(haze,ceiling,st);
	vec3 cloud=mix(mix(haze*.75,ceiling*.79,st),haze*1.17,clamp(.36+1.62*(.56-n)+.43*light,0.,1.));
	vec3 color=mix(sky_col,cloud,cover*.92);
	vec3 solar=mix(mix(vec3(1.,.80,.52),vec3(1.,.37,.11),copper),vec3(.6,.77,1.),dark);
	color+=solar*(.09*pow(light,6.)+.19*pow(light,24.)+.55*pow(light,198.))*(1.-cover*.86);
	color+=solar*1.18*smoothstep(.99961,.99974,light)*(1.-.77*cover);
	color=mix(haze,color,smoothstep(.0,.115,h));
	COLOR=max(color,vec3(.001));
}
