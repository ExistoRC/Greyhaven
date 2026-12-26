shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform float night = 0.0;
varying vec3 world;
varying vec3 normal_world;
varying flat float pattern;
varying flat vec3 paint;
varying flat vec3 centre;

void vertex(){
	world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
	normal_world=normalize(MODEL_NORMAL_MATRIX*NORMAL);
	pattern=floor(INSTANCE_CUSTOM.r*16.+.5);
	paint=COLOR.rgb;
	centre=MODEL_MATRIX[3].xyz;
	if(pattern>12.5 && pattern<13.5){
		VERTEX.x+=.024*sin(TIME*1.08+world.z*3.+centre.x)*abs(VERTEX.y);
	}
}
float hash(vec2 p){
	vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
	p3+=dot(p3,p3.yzx+33.33);
	return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
	vec2 a=floor(p),t=fract(p);
	t=t*t*(3.-2.*t);
	return mix(mix(hash(a),hash(a+vec2(1,0)),t.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),t.x),t.y);
}
void fragment(){
	int k=int(pattern);
	vec3 n=abs(normal_world);
	vec2 uv=n.y>.67?world.xz:(n.z>n.x?world.xy:world.zy);
	vec3 c=paint;
	float r=.76;
	float near_d=1.-smoothstep(18.,60.,length(VERTEX));
	if(k==1||k==2||k==3||k==5||k==6||k==10){
		vec2 units=k==1?vec2(.37,.155):(k==2?vec2(.77,.36):(k==3?vec2(.34,.25):(k==5?vec2(.34,.195):(k==6?vec2(.88,.53):vec2(2.15,.162)))));
		vec2 a=uv/units;
		if(k==5||k==1)a+=.026*noise(uv*13.);
		a.x+=.5*mod(floor(a.y),2.);
		vec2 id=floor(a);
		float var=hash(id);
		vec2 f=fract(a);
		vec2 d=min(f,1.-f)*units;
		float seam=min(d.x,d.y);
		float w=.008+min(.04,.34*length(fwidth(uv)));
		float inside=smoothstep(.001,w,seam);
		float value=.77+.45*var;
		value*=.88+.18*noise(uv*5.);
		if(k==3)value*=.66+.37*f.y;
		if(k==5||k==6)r=.39+.38*var;
		if(k==10)value*=.79+.34*noise(uv*vec2(3.,95.));
		vec3 joint=k==1?vec3(.205,.176,.139):c*.25;
		float lip=((1.-smoothstep(.009,.032,d.y))*sign(.5-f.y)+(1.-smoothstep(.008,.025,d.x))*sign(.5-f.x))*.14;
		c=mix(c*value,mix(joint,c*(value+lip),inside),near_d);
		float fleck=noise(uv*17.)-.5;
		float wet=(k==5||k==6)?smoothstep(.32,.66,noise(uv*.74)+.16*fleck):0.;
		vec2 edge=(1.-smoothstep(vec2(.003),vec2(.024),d))*sign(f-.5);
		vec3 off=n.y>.67?vec3(edge.x,0.,edge.y):(n.z>n.x?vec3(edge,0.):vec3(0.,edge.y,edge.x));
		float mask=near_d*(1.-smoothstep(.006,.036,length(fwidth(uv))));
		NORMAL=normalize(NORMAL+mat3(VIEW_MATRIX)*off*(.168-.041*wet)*mask);
		c*=mix(1.,.958+.30*fleck,near_d);
		if(k==1||k==2){
			float foot=1.-smoothstep(.02,1.06,world.y-(.65*smoothstep(-38.6,-29.4,world.z)+1.15*smoothstep(-4.6,4.6,world.z)+.95*smoothstep(29.4,38.6,world.z)));
			c*=1.-foot*(.33+.12*fleck);
		}
		c=mix(c,c*vec3(.68,.75,.78),wet);
		r=mix(r,.23,wet*.82);
	} else if(k==4){
		c*=.71+.45*noise(uv*vec2(42.,2.3));
		r=.61;
	} else if(k==7){
		r=.32;
		METALLIC=.56;
	} else if(k==8){
		float band=noise(uv*vec2(13.,.83));
		float lit=step(.58,hash(floor(centre.xz*.72)+floor(centre.y*.65)));
		c*=.64+band*.55;
		EMISSION=mix(vec3(.012,.022,.029),vec3(.68,.32,.105),lit)*(.68+.48*band)*(.48+.78*night);
		r=.18;
		METALLIC=.32;
	} else if(k==9){
		EMISSION=c*(.69+night*2.73);
	} else if(k==12||k==13){
		float autumn=clamp((world.y-centre.y)*.72+.46,.0,1.);
		c=mix(c*.42,c*vec3(1.56,1.22,.78),autumn);
		c*=.74+.57*hash(floor(world.xz*11.)+floor(world.y*11.));
		if(k==13)EMISSION=c*.135*(1.-night);
		r=.89;
	} else if(k==11){
		c*=.73+.46*noise(uv*5.);
	}
	if(k!=9&&k!=8){
		float weather=noise(uv*1.25)*noise(uv*7.1);
		c*=.84+weather*.424;
	}
	ALBEDO=c;
	ROUGHNESS=r;
}
