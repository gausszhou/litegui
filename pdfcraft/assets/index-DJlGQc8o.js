var bs=Object.defineProperty;var vs=(e,t,a)=>t in e?bs(e,t,{enumerable:!0,configurable:!0,writable:!0,value:a}):e[t]=a;var $=(e,t,a)=>vs(e,typeof t!="symbol"?t+"":t,a);(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))s(n);new MutationObserver(n=>{for(const o of n)if(o.type==="childList")for(const i of o.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&s(i)}).observe(document,{childList:!0,subtree:!0});function a(n){const o={};return n.integrity&&(o.integrity=n.integrity),n.referrerPolicy&&(o.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?o.credentials="include":n.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function s(n){if(n.ep)return;n.ep=!0;const o=a(n);fetch(n.href,o)}})();function ys(e){return{all:e=e||new Map,on:function(t,a){var s=e.get(t);s?s.push(a):e.set(t,[a])},off:function(t,a){var s=e.get(t);s&&(a?s.splice(s.indexOf(a)>>>0,1):e.set(t,[]))},emit:function(t,a){var s=e.get(t);s&&s.slice().map(function(n){n(a)}),(s=e.get("*"))&&s.slice().map(function(n){n(t,a)})}}}const ws="data-lg-container",Ut="data-lg-theme";class Mt{constructor(){$(this,"emitter",ys())}on(t,a){return this.emitter.on(t,a),this}off(t,a){return this.emitter.off(t,a),this}once(t,a){const s=n=>{this.off(t,s),a(n)};return this.on(t,s)}emit(t,a){return this.emitter.emit(t,a),this}removeAllListeners(){return this.emitter.all.clear(),this}}new Mt;function ks(e){let t=!0;return()=>{t&&(t=!1)}}function ya(e){return e?typeof e=="string"?document.querySelector(e):e:null}class xs{constructor(t={}){$(this,"root");$(this,"backdrop");$(this,"deactivateRoot",null);this.root=document.createElement("div"),this.root.className=["lg-container",t.className].filter(Boolean).join(" "),this.root.setAttribute(ws,""),this.backdrop=document.createElement("div"),this.backdrop.className="lg-modal-backdrop",this.backdrop.style.display="none",this.root.appendChild(this.backdrop),this.setTheme(t.theme??null);const a=ya(t.parent);a==null||a.appendChild(this.root)}append(...t){for(const a of t){const s=typeof a=="string"?document.createTextNode(a):a;this.root.insertBefore(s,this.backdrop)}return this}mountInto(t){const a=ya(t);return a==null||a.appendChild(this.root),this}setTheme(t){return t==="dark"||t==="light"?this.root.setAttribute(Ut,t):this.root.removeAttribute(Ut),this}getTheme(){const t=this.root.getAttribute(Ut);return t==="dark"||t==="light"?t:null}get active(){return this.deactivateRoot!==null}activate(){this.deactivateRoot||(this.deactivateRoot=ks({root:this.root,content:this.root,modalbg:this.backdrop}));const t=this.deactivateRoot;return()=>{t(),this.deactivateRoot===t&&(this.deactivateRoot=null)}}dispose(){var t;(t=this.deactivateRoot)==null||t.call(this),this.deactivateRoot=null,this.root.remove()}}const $s="0 0 24 24",Ms=1.6,Es={plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',check:'<path d="M4.5 12.5l5 5 10-10"/>',search:'<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3.2v2.4M12 18.4v2.4M3.2 12h2.4M18.4 12h2.4M6.2 6.2l1.7 1.7M16.1 16.1l1.7 1.7M17.8 6.2l-1.7 1.7M7.9 16.1l-1.7 1.7"/>',more:'<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>',undo:'<path d="M9 5L4 10l5 5"/><path d="M4 10h9a6 6 0 016 6v1"/>',redo:'<path d="M15 5l5 5-5 5"/><path d="M20 10h-9a6 6 0 00-6 6v1"/>',eye:'<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',"eye-off":'<path d="M4 4l16 16"/><path d="M9.5 6.3A9.6 9.6 0 0112 6c6 0 9.5 6 9.5 6a17 17 0 01-3 3.6M6.3 8.2A16.7 16.7 0 002.5 12S6 18 12 18a9.6 9.6 0 003.3-.6"/><path d="M9.7 9.9a3 3 0 004.3 4.2"/>',lock:'<rect x="5.5" y="10.5" width="13" height="9.5" rx="1.6"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/>',unlock:'<rect x="5.5" y="10.5" width="13" height="9.5" rx="1.6"/><path d="M8.5 10.5V8a3.5 3.5 0 016.7-1.4"/>',trash:'<path d="M4.5 7h15"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.8 13h9.4l.8-13"/><path d="M10.5 10.5v6M13.5 10.5v6"/>',copy:'<rect x="9" y="9" width="11" height="11" rx="1.6"/><path d="M15 9V5.5A1.5 1.5 0 0013.5 4H5.5A1.5 1.5 0 004 5.5v8A1.5 1.5 0 005.5 15H9"/>',save:'<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',download:'<path d="M12 3.5v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4.5 20h15"/>',upload:'<path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4.5 20h15"/>',play:'<path d="M8 5.2l11 6.8-11 6.8z" fill="currentColor" stroke="none"/>',pause:'<rect x="7" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.6" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/>',stop:'<rect x="6.5" y="6.5" width="11" height="11" rx="1.6" fill="currentColor" stroke="none"/>',"skip-back":'<path d="M17 6.5l-8 5.5 8 5.5z" fill="currentColor" stroke="none"/><path d="M7 5.5v13"/>',"skip-forward":'<path d="M7 6.5l8 5.5-8 5.5z" fill="currentColor" stroke="none"/><path d="M17 5.5v13"/>',info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/>',warning:'<path d="M12 4l8.5 15h-17z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>',error:'<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',success:'<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.8 2.8L16.5 9"/>',"chevron-down":'<path d="M6 9.5l6 6 6-6"/>',"chevron-up":'<path d="M6 14.5l6-6 6 6"/>',"chevron-left":'<path d="M14.5 6l-6 6 6 6"/>',"chevron-right":'<path d="M9.5 6l6 6-6 6"/>',"arrow-up":'<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',"arrow-down":'<path d="M12 5v14"/><path d="M18 13l-6 6-6-6"/>',grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',"zoom-in":'<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/><path d="M7.8 10.5h5.4M10.5 7.8v5.4"/>',"zoom-out":'<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/><path d="M7.8 10.5h5.4"/>',fit:'<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>',hand:'<path d="M8 12.5V6a1.6 1.6 0 013.2 0v5"/><path d="M11.2 11V4.8a1.6 1.6 0 013.2 0V11"/><path d="M14.4 11V6.6a1.6 1.6 0 013.2 0v7.2c0 3.4-2.4 6.2-5.8 6.2-2.6 0-4.2-1.3-5.6-3.6L4.6 13a1.6 1.6 0 012.5-2l.9 1.5"/>',pen:'<path d="M12 3l6.5 8.4-2.1 8.3-4.4-3-4.4 3-2.1-8.3z"/><circle cx="12" cy="11.5" r="1.6"/>',text:'<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',folder:'<path d="M3.5 6.5h6l2 2.5h9v10.5h-17z"/>',file:'<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5V8h4"/>',refresh:'<path d="M20 12a8 8 0 11-2.4-5.7"/><path d="M20 3.5V8h-4.5"/>',filter:'<path d="M4 5h16l-6.5 7.5V20l-3-2v-5.5z"/>',star:'<path d="M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',color:'<path d="M12 3.5c4.7 0 8.5 3.8 8.5 8.5 0 2.5-1.6 4-3.6 4h-1.2a1.7 1.7 0 00-1.3 2.8c.5.7.2 1.7-.7 1.7A8.5 8.5 0 1112 3.5z"/><circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="7.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="10" r="1.2" fill="currentColor" stroke="none"/>',link:'<path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1.5 1.5"/><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1.5-1.5"/>',external:'<path d="M14 4h6v6"/><path d="M20 4L11 13"/><path d="M18 14.5V20H4V6h5.5"/>',layers:'<path d="M12 3.5l8.5 4.5L12 12.5 3.5 8z"/><path d="M3.5 12L12 16.5 20.5 12"/><path d="M3.5 16L12 20.5 20.5 16"/>',list:'<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12"/><circle cx="4.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>',drag:'<circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none"/>',"rotate-ccw":'<path d="M4 12a8 8 0 112.4 5.7"/><path d="M4 20.5V16h4.5"/>',"rotate-cw":'<path d="M20 12a8 8 0 10-2.4 5.7"/><path d="M20 20.5V16h-4.5"/>'},wa=new Map(Object.entries(Es));function Ss(e){return typeof e=="number"?`${e}px`:e}function Gt(e){return e.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;")}function Ts(e,t={}){const a=wa.has(e)?wa.get(e):"";if(!a)return"";const s=Ss(t.size??16),n=t.strokeWidth??Ms,o=t.viewBox??$s,i=t.className?` class="${Gt(`lg-icon ${t.className}`.trim())}"`:' class="lg-icon"',l=t.title?` role="img" aria-label="${Gt(t.title)}"`:' aria-hidden="true"',p=t.title?`<title>${Gt(t.title)}</title>`:"";return`<svg${i}${l} viewBox="${o}" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round">${p}${a}</svg>`}const pt=Ts,Pe=8;class Cs extends Mt{constructor(a={}){super();$(this,"root");$(this,"contentElement");$(this,"placement");$(this,"options");$(this,"anchor");$(this,"openState",!1);$(this,"cleanup",[]);this.options=a,this.placement=a.placement??"auto",this.root=document.createElement("div"),this.root.className=["lg-popover","lg-popover--bottom",a.className||""].filter(Boolean).join(" "),a.id&&(this.root.id=a.id),a.width!==void 0&&(this.root.style.width=typeof a.width=="number"?`${a.width}px`:a.width),a.minWidth!==void 0?this.root.style.minWidth=typeof a.minWidth=="number"?`${a.minWidth}px`:a.minWidth:this.root.style.minWidth="120px",a.role&&this.root.setAttribute("role",a.role),a.ariaLabel&&this.root.setAttribute("aria-label",a.ariaLabel),this.contentElement=document.createElement("div"),this.contentElement.className="lg-popover__content",this.root.appendChild(this.contentElement),this.anchor=a.anchor,a.content!==void 0&&this.setContent(a.content)}get isOpen(){return this.openState}open(a){var n,o;a&&(this.anchor=a);const s=this.options.container??document.body;return this.root.parentElement!==s&&s.appendChild(this.root),this.openState=!0,this.root.style.visibility="hidden",this.root.style.display="block",this.reposition(),this.root.style.visibility="",this.root.classList.add("lg-popover--open"),this.bindDismiss(),(o=(n=this.options).onOpen)==null||o.call(n),this.emit("open",this),this}close(a="manual"){var s,n;if(!this.openState)return this;this.openState=!1,this.root.classList.remove("lg-popover--open"),this.root.style.display="none";for(const o of this.cleanup)o();return this.cleanup=[],(n=(s=this.options).onClose)==null||n.call(s),this.emit("close",a),this}toggle(a){return this.openState?this.close():this.open(a)}setContent(a){return typeof a=="string"?this.contentElement.innerHTML=a:(this.contentElement.textContent="",this.contentElement.appendChild(a)),this.openState&&this.reposition(),this}setAnchor(a){return this.anchor=a,this.openState&&this.reposition(),this}reposition(){if(!this.openState||!this.anchor)return this;const a=this.resolvePlacement();this.root.classList.remove("lg-popover--bottom","lg-popover--top","lg-popover--right","lg-popover--left"),this.root.classList.add(`lg-popover--${a.split("-")[0]}`);const s=this.measureAnchor(),n=this.root.offsetWidth,o=this.root.offsetHeight,i=this.options.offset??4,l=window.innerWidth,p=window.innerHeight;let r=s.left,c=s.bottom+i;return a==="bottom"?r=s.left+s.width/2-n/2:a==="bottom-end"?r=s.right-n:a==="top"?(r=s.left+s.width/2-n/2,c=s.top-o-i):a==="top-start"?c=s.top-o-i:a==="top-end"?(r=s.right-n,c=s.top-o-i):a==="right"||a==="right-start"?(r=s.right+i,c=s.top+s.height/2-o/2,a==="right-start"&&(c=s.top)):(a==="left"||a==="left-start")&&(r=s.left-n-i,c=s.top+s.height/2-o/2,a==="left-start"&&(c=s.top)),r=ka(r,Pe,Math.max(Pe,l-n-Pe)),c=ka(c,Pe,Math.max(Pe,p-o-Pe)),this.root.style.left=`${Math.round(r)}px`,this.root.style.top=`${Math.round(c)}px`,this}measureAnchor(){const a=this.anchor;if(!a)return{left:0,top:0,right:0,bottom:0,width:0,height:0};if(a instanceof HTMLElement){const s=a.getBoundingClientRect();return{left:s.left,top:s.top,right:s.right,bottom:s.bottom,width:s.width,height:s.height}}return{left:a.x,top:a.y,right:a.x,bottom:a.y,width:0,height:0}}resolvePlacement(){const a=this.placement==="auto"?"bottom-start":this.placement;if(this.placement==="auto"&&this.anchor){const s=this.measureAnchor(),n=window.innerHeight-s.bottom,o=this.root.offsetHeight+(this.options.offset??4);if(n<o&&s.top>n)return a.replace(/^bottom/,"top")}return a}bindDismiss(){const a=o=>{const i=o.target;i&&(this.root.contains(i)||this.anchor instanceof HTMLElement&&this.anchor.contains(i)||this.close("outside"))},s=o=>{o.key==="Escape"&&this.options.closeOnEscape!==!1&&(o.stopPropagation(),this.close("escape"))},n=()=>{this.openState&&this.reposition()};this.options.closeOnOutside!==!1&&(document.addEventListener("pointerdown",a,!0),this.cleanup.push(()=>document.removeEventListener("pointerdown",a,!0))),this.options.closeOnEscape!==!1&&(document.addEventListener("keydown",s,!0),this.cleanup.push(()=>document.removeEventListener("keydown",s,!0))),window.addEventListener("resize",n),window.addEventListener("scroll",n,!0),this.cleanup.push(()=>window.removeEventListener("resize",n)),this.cleanup.push(()=>window.removeEventListener("scroll",n,!0))}}function ka(e,t,a){return Math.min(Math.max(e,t),a)}const Ls={closeOnSelect:!0},se=[];let xa=!1;function De(){for(const e of[...se].reverse())e.close()}function As(){xa||(xa=!0,document.addEventListener("pointerdown",e=>{var a,s;if(!se.length)return;const t=e.target;if(t){for(const n of se)if(n.root.contains(t)||(s=(a=n.anchor)==null?void 0:a.contains)!=null&&s.call(a,t))return;De()}},!0),document.addEventListener("keydown",e=>{se.length&&e.key==="Escape"&&(e.preventDefault(),e.stopPropagation(),De())},!0),window.addEventListener("resize",De),window.addEventListener("scroll",De,!0))}class Et extends Mt{constructor(a=[],s={}){super();$(this,"popover");$(this,"root");$(this,"items");$(this,"anchor",null);$(this,"options");$(this,"activeIndex",-1);$(this,"submenu",null);$(this,"submenuFor",null);$(this,"hoverTimer",0);$(this,"focusTimer",0);$(this,"handleKeyDown",a=>{var s,n,o;switch(a.key){case"ArrowDown":this.moveActive(1),a.preventDefault();break;case"ArrowUp":this.moveActive(-1),a.preventDefault();break;case"Home":{const i=this.enabledIndexes()[0];i!==void 0&&this.setActive(i),a.preventDefault();break}case"End":{const i=this.enabledIndexes(),l=i[i.length-1];l!==void 0&&this.setActive(l),a.preventDefault();break}case"ArrowRight":{const i=this.items[this.activeIndex];if((s=i==null?void 0:i.submenu)!=null&&s.length){this.openSubmenu(i,this.activeIndex);const l=(n=this.submenu)==null?void 0:n.enabledIndexes()[0];l!==void 0&&((o=this.submenu)==null||o.setActive(l))}a.preventDefault();break}case"ArrowLeft":this.closeSubmenu(),a.preventDefault();break;case"Enter":case" ":{const i=this.items[this.activeIndex];i&&!i.disabled&&this.activate(this.activeIndex),a.preventDefault();break}}});this.items=a,this.options={...Ls,...s},this.root=document.createElement("div"),this.root.className=["lg-popup-menu",s.className||""].filter(Boolean).join(" "),this.root.setAttribute("role","menu"),this.root.setAttribute("aria-label",s.ariaLabel??"Menu"),this.root.tabIndex=-1,this.popover=new Cs({id:s.id,className:["lg-popup-menu-popover",s.className||""].filter(Boolean).join(" "),content:this.root,width:s.width,minWidth:s.minWidth,placement:s.placement??"bottom-start",container:s.container,role:"presentation",closeOnEscape:!1,closeOnOutside:!1}),this.root.addEventListener("keydown",this.handleKeyDown),this.render()}get isOpen(){return this.popover.isOpen}open(a,s){s&&(this.items=s),a instanceof HTMLElement&&(this.anchor=a),this.render(),As(),this.popover.open(a),se.includes(this)||se.push(this);const n=this.enabledIndexes()[0];return n!==void 0&&this.setActive(n),n!==void 0&&(this.focusTimer=window.setTimeout(()=>{this.isOpen&&!this.root.contains(document.activeElement)&&this.setActive(this.activeIndex)},0)),this.emit("open",this),this}close(){if(this.focusTimer&&window.clearTimeout(this.focusTimer),this.focusTimer=0,!this.popover.isOpen&&!se.includes(this))return this;this.closeSubmenu(),this.popover.close("menu"),this.popover.root.remove(),this.anchor=null;const a=se.indexOf(this);a!==-1&&se.splice(a,1);const s=document.activeElement;return s instanceof HTMLElement&&this.root.contains(s)&&s.blur(),this.emit("close",this),this}setItems(a){return this.items=a,this.render(),this}render(){this.root.textContent="",this.activeIndex=-1,this.items.forEach((a,s)=>{var p,r;if(a.separator){const c=document.createElement("div");c.className="lg-popup-menu__separator",c.setAttribute("role","separator"),this.root.appendChild(c);return}if(a.header){const c=document.createElement("div");c.className="lg-popup-menu__header",c.textContent=a.header,this.root.appendChild(c);return}if(a.swatchGrid){const c=document.createElement("div");c.className="lg-popup-menu__swatches",c.style.setProperty("--lg-swatch-grid-columns",String(a.swatchGrid.columns??8));for(const g of a.swatchGrid.colors){const b=document.createElement("button");b.type="button",b.className="lg-popup-menu__swatch-cell",b.style.background=g==="transparent"?"#ffffff":g,b.title=g==="transparent"?"No fill":g,b.setAttribute("aria-label",b.title),b.addEventListener("click",()=>{var k,m,h;(m=(k=a.swatchGrid)==null?void 0:k.onSelect)==null||m.call(k,g),(h=a.action)==null||h.call(a,a),a.keepOpen||De()}),c.appendChild(b)}this.root.appendChild(c);return}const n=document.createElement("button");if(n.type="button",n.className="lg-popup-menu__item",n.dataset.index=String(s),n.setAttribute("role","menuitem"),a.id&&(n.dataset.id=a.id),a.attrs)for(const[c,g]of Object.entries(a.attrs))n.setAttribute(c,g);a.checked!==void 0&&(n.classList.toggle("lg-popup-menu__item--checked",a.checked),n.setAttribute("role","menuitemcheckbox"),n.setAttribute("aria-checked",String(!!a.checked))),a.disabled&&(n.classList.add("lg-popup-menu__item--disabled"),n.disabled=!0,n.setAttribute("aria-disabled","true")),a.danger&&n.classList.add("lg-popup-menu__item--danger"),(p=a.submenu)!=null&&p.length&&(n.classList.add("lg-popup-menu__item--has-submenu"),n.setAttribute("aria-haspopup","menu"),n.setAttribute("aria-expanded","false"));const o=a.checkPosition==="end",i=document.createElement("span");if(i.className="lg-popup-menu__check",a.checked&&(i.innerHTML=pt("check",{size:12})),o||n.appendChild(i),a.swatch){const c=document.createElement("span");c.className="lg-popup-menu__swatch",c.style.background=a.swatch,c.setAttribute("aria-hidden","true"),n.appendChild(c)}if(a.icon&&pt(a.icon)){const c=document.createElement("span");c.className="lg-popup-menu__icon",c.innerHTML=pt(a.icon,{size:14}),n.appendChild(c)}const l=document.createElement("span");if(l.className="lg-popup-menu__label",l.textContent=a.label??"",n.appendChild(l),a.hint){const c=document.createElement("span");c.className="lg-popup-menu__hint",c.textContent=a.hint,n.appendChild(c)}if(a.shortcut){const c=document.createElement("span");c.className="lg-popup-menu__shortcut",c.textContent=a.shortcut,n.appendChild(c)}if(o&&n.appendChild(i),(r=a.submenu)!=null&&r.length){const c=document.createElement("span");c.className="lg-popup-menu__submenu-arrow",c.innerHTML=pt("chevron-right",{size:12}),n.appendChild(c)}n.addEventListener("pointerenter",()=>{this.setActive(s),this.options.submenuTrigger==="hover"&&this.scheduleHoverSubmenu(a,s)}),n.addEventListener("pointerleave",()=>this.cancelHoverSubmenu()),n.addEventListener("click",()=>this.activate(s)),this.root.appendChild(n)})}enabledIndexes(){const a=[];return this.items.forEach((s,n)=>{!s.separator&&!s.header&&!s.disabled&&a.push(n)}),a}setActive(a){this.activeIndex=a;for(const n of this.rowElements())n.classList.toggle("lg-popup-menu__item--active",Number(n.dataset.index)===a);const s=this.rowFor(a);s&&this.popover.isOpen&&s.focus({preventScroll:!0}),this.emit("active",this.items[a])}rowElements(){return[...this.root.querySelectorAll(".lg-popup-menu__item")]}rowFor(a){return this.root.querySelector(`.lg-popup-menu__item[data-index="${a}"]`)}moveActive(a){const s=this.enabledIndexes();if(!s.length)return;const n=s.indexOf(this.activeIndex),o=n===-1?a>0?0:s.length-1:(n+a+s.length)%s.length;this.setActive(s[o])}scheduleHoverSubmenu(a,s){var n;if(this.cancelHoverSubmenu(),!((n=a.submenu)!=null&&n.length)){this.closeSubmenu();return}this.hoverTimer=window.setTimeout(()=>this.openSubmenu(a,s),120)}cancelHoverSubmenu(){this.hoverTimer&&window.clearTimeout(this.hoverTimer),this.hoverTimer=0}activate(a){var n,o,i,l;const s=this.items[a];if(!(!s||s.disabled)){if((n=s.submenu)!=null&&n.length){this.openSubmenu(s,a);return}(o=s.action)==null||o.call(s,s),(l=(i=this.options).onSelect)==null||l.call(i,s),this.emit("select",s),!s.keepOpen&&this.options.closeOnSelect!==!1&&De()}}openSubmenu(a,s){const n=this.rowFor(s);if(!n||this.submenu&&this.submenuFor===n)return;this.closeSubmenu(),this.submenu=new Et(a.submenu,{container:this.options.container,className:this.options.className,minWidth:this.options.minWidth,submenuTrigger:this.options.submenuTrigger,closeOnSelect:this.options.closeOnSelect,onSelect:i=>{var l,p;(p=(l=this.options).onSelect)==null||p.call(l,i),this.emit("select",i)}}),this.submenuFor=n,n.setAttribute("aria-expanded","true"),n.classList.add("lg-popup-menu__item--submenu-open"),this.submenu.open(n,a.submenu);const o=this.submenu.popover.root;o.classList.add("lg-popover--submenu"),o.style.zIndex=String(9e3+se.length),this.emit("submenu-open",a)}closeSubmenu(){this.cancelHoverSubmenu(),this.submenu&&(this.submenu.close(),this.submenu=null,this.submenuFor&&(this.submenuFor.setAttribute("aria-expanded","false"),this.submenuFor.classList.remove("lg-popup-menu__item--submenu-open"),this.submenuFor=null))}}let Is=0;class Ps extends Mt{constructor(a={}){super();$(this,"root");$(this,"placement");$(this,"max");$(this,"defaultDuration");$(this,"container");$(this,"timers",new Map);$(this,"items",new Map);this.placement=a.placement==="top"?"top":"bottom",this.max=Math.max(1,a.max??4),this.defaultDuration=a.duration??2400,this.container=a.container,this.root=document.createElement("div"),this.root.className=["lg-toast-host",this.placement==="top"?"lg-toast-host--top":"lg-toast-host--bottom",a.className||""].filter(Boolean).join(" "),this.root.setAttribute("role","status"),this.root.setAttribute("aria-live","polite"),this.root.setAttribute("aria-atomic","false")}appendTo(a){const s=a??this.container??document.body;return s&&this.root.parentElement!==s&&s.appendChild(this.root),this}show(a,s={}){var p;this.appendTo();const n=s.id??`toast-${++Is}`,o=this.items.get(n);if(o)return this.setMessage(o.element,a),o.element.className=this.itemClassName(s.tone,s.className),this.restartTimer(n,s.duration),o;const i=document.createElement("div");i.className=this.itemClassName(s.tone,s.className),i.dataset.toastId=n,this.setMessage(i,a);const l={id:n,element:i,dismiss:()=>this.dismiss(n)};if(this.items.set(n,l),s.closeLabel){const r=document.createElement("button");r.type="button",r.className="lg-toast__close",r.setAttribute("aria-label",s.closeLabel),r.textContent="×",r.addEventListener("click",()=>this.dismiss(n)),i.appendChild(r)}return this.root.appendChild(i),requestAnimationFrame(()=>i.classList.add("lg-toast--visible")),(p=i.animate)==null||p.call(i,[{opacity:0,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{duration:160,easing:"ease-out"}),this.enforceMax(),this.restartTimer(n,s.duration),this.emit("show",{id:n,message:i.textContent}),l}dismiss(a){const s=typeof a=="string"?a:a.id,n=this.items.get(s);return n?(this.clearTimer(s),this.items.delete(s),n.element.classList.remove("lg-toast--visible"),n.element.remove(),this.emit("dismiss",{id:s}),this):this}dismissAll(){for(const a of[...this.items.keys()])this.dismiss(a);return this}get size(){return this.items.size}itemClassName(a="info",s){return["lg-toast",`lg-toast--${a}`,s||""].filter(Boolean).join(" ")}setMessage(a,s){let n=a.querySelector(".lg-toast__message");n||(n=document.createElement("span"),n.className="lg-toast__message",a.prepend(n)),typeof s=="string"?n.textContent=s:(n.textContent="",n.appendChild(s))}restartTimer(a,s){this.clearTimer(a);const n=s??this.defaultDuration;if(n<=0)return;const o=window.setTimeout(()=>this.dismiss(a),n);this.timers.set(a,o)}clearTimer(a){const s=this.timers.get(a);s!==void 0&&(window.clearTimeout(s),this.timers.delete(a))}enforceMax(){const a=[...this.items.keys()];for(;a.length>this.max;){const s=a.shift();this.dismiss(s)}}}let $a=0;function v(e){return $a+=1,`${e}-${$a}`}const Rs={cover:{label:"Cover",title:"Cover",section:"Cover"},contents:{label:"i",title:"Contents",section:"Front matter"},foreword:{label:"ii",title:"Why a specimen?",section:"Foreword"},chapter:{label:"1",title:"Setting Text",section:"Setting Text"},features:{label:"2",title:"OpenType Features",section:"OpenType Features"},expressive:{label:"3",title:"Expressive Type",section:"Expressive Type"},scripts:{label:"4",title:"Scripts of the World",section:"Scripts of the World"},math:{label:"5",title:"Mathematics",section:"Mathematics"},vector:{label:"6",title:"Vector Graphics",section:"Vector Graphics"},tables:{label:"7",title:"Data & Tables",section:"Data & Tables"},code:{label:"8",title:"Code & Images",section:"Code & Images"},markup:{label:"9",title:"Review & Markup",section:"Review & Markup"},form:{label:"10",title:"Interactive Form",section:"Interactive Form"},blank:{label:"",title:"Blank page",section:"Untitled"},checklist:{label:"1",title:"Site checklist",section:"Field notes"},invoice:{label:"2",title:"Invoice 2026-114",section:"Billing"},terms:{label:"3",title:"Terms & signature",section:"Terms"},grid:{label:"4",title:"Appendix: work grid",section:"Appendix"}};function N(e,t={}){const a=Rs[e];return{id:v("page"),kind:e,label:a.label,title:a.title,section:a.section,rotation:0,...t}}function dt(e,t,a,s){return{id:v("reply"),author:e,initials:t,date:a,body:s}}function U(e){return{id:v("comment"),replies:e.replies??[],...e}}const Ue={author:"PdfCraft Reviewer",initials:"PR",accent:"#c2412d"},Ke={author:"Layout Editor",initials:"LE",accent:"#3c6e9f"},ut={author:"Type Engine",initials:"TE",accent:"#8a6d3b"},Ds={title:"pdfcraft-showcase",author:"The PdfCraft contributors",subject:"A specimen document for the LiteGUI PDF workbench demo",keywords:"typography, pdf, specimen, litegui, demo"};function Ca(){const e=[N("cover",{label:"Cover"}),N("contents"),N("foreword"),N("chapter"),N("features"),N("expressive"),N("scripts"),N("math"),N("vector"),N("tables"),N("code"),N("markup"),N("form")],t=l=>e.find(p=>p.kind===l).id,a=[U({...Ue,pageId:t("foreword"),kind:"highlight",date:"2026-09-30 15:32",quote:"Every kerning pair is a small promise",body:"Keep this wording — it is the thesis of the whole specimen.",replies:[dt("Layout Editor","LE","2026-09-30 15:36","Agreed. I moved it into the pull quote slot.")]}),U({...Ke,pageId:t("foreword"),kind:"note",date:"2026-09-30 15:40",body:"The tracking ladder needs a real 0 row; the current caption reads -0."}),U({...Ue,pageId:t("chapter"),kind:"note",date:"2026-09-30 15:43",body:"Drop cap: two lines deep and baseline-aligned with the first line of the column."}),U({...Ue,pageId:t("chapter"),kind:"highlight",date:"2026-09-30 15:44",quote:"Good typography is noticed only when it is missing.",body:"Pull quote candidate. Set it across both columns.",replies:[dt("Type Engine","TE","2026-09-30 15:49","Fits in two lines at 26pt with 3pt of tracking.")]}),U({...ut,pageId:t("features"),kind:"highlight",date:"2026-09-30 15:51",quote:"ffi · ffl · ff",body:"All three ligatures are present in the text face, including the rare ffl."}),U({...Ke,pageId:t("expressive"),kind:"note",date:"2026-09-30 15:56",body:"Keep the layered word inside the trim: the shadow bleeds past the margin at 125%."}),U({...Ke,pageId:t("scripts"),kind:"note",date:"2026-09-30 16:02",body:"Vertical Japanese in the right margin reads top-to-bottom, right-to-left."}),U({...ut,pageId:t("math"),kind:"note",date:"2026-09-30 16:05",body:"The integral limits should be centred on the sign, not the sigma."}),U({...Ke,pageId:t("vector"),kind:"note",date:"2026-09-30 16:09",body:"Colour chips: four sRGB stops, names set in small caps below each swatch."}),U({...Ue,pageId:t("tables"),kind:"highlight",date:"2026-09-30 16:12",quote:"Q3 figures are provisional",body:"Add a footnote so nobody quotes this row in a deck.",replies:[dt("Layout Editor","LE","2026-09-30 16:15","Footnote 4 added under the table."),dt("PdfCraft Reviewer","PR","2026-09-30 16:18","Resolved — keeping it for the next revision.")]}),U({...ut,pageId:t("code"),kind:"note",date:"2026-09-30 16:21",body:"The listing overflows its column by 4pt in the current font."}),U({...Ue,pageId:t("markup"),kind:"highlight",date:"2026-09-30 16:26",quote:"Sticky notes hold threaded discussions",body:"Marker colour should match the comment rail accent."}),U({author:"Rina Okafor",initials:"RO",accent:"#3f7d5c",pageId:t("markup"),kind:"underline",date:"2026-09-30 16:29",quote:"Please cite a source for this claim.",body:"Underline comments are a nice extra: they never obscure the glyphs."}),U({...ut,pageId:t("form"),kind:"textbox",date:"2026-09-30 16:34",body:"FreeText: typed straight onto the page, with a /DA and rich text."})],s=[{id:v("bm"),title:"Cover",pageId:t("cover"),depth:0},{id:v("bm"),title:"Contents",pageId:t("contents"),depth:0},{id:v("bm"),title:"Why a specimen?",pageId:t("foreword"),depth:0},{id:v("bm"),title:"Chapter One — Setting Text",pageId:t("chapter"),depth:0},{id:v("bm"),title:"Setting Text",pageId:t("chapter"),depth:1},{id:v("bm"),title:"OpenType Features",pageId:t("features"),depth:1},{id:v("bm"),title:"Chapter Two — Expressive Type",pageId:t("expressive"),depth:0},{id:v("bm"),title:"Expressive Type",pageId:t("expressive"),depth:1},{id:v("bm"),title:"Scripts of the World",pageId:t("scripts"),depth:1},{id:v("bm"),title:"Chapter Three — Form & Figure",pageId:t("math"),depth:0},{id:v("bm"),title:"Mathematics",pageId:t("math"),depth:1},{id:v("bm"),title:"Vector Graphics",pageId:t("vector"),depth:1},{id:v("bm"),title:"Data & Tables",pageId:t("tables"),depth:1},{id:v("bm"),title:"Chapter Four — Production",pageId:t("code"),depth:0},{id:v("bm"),title:"Code & Images",pageId:t("code"),depth:1},{id:v("bm"),title:"Review & Markup",pageId:t("markup"),depth:1},{id:v("bm"),title:"Interactive Form",pageId:t("form"),depth:1}],n=t("form"),o=(l,p)=>({id:l,name:p,pageId:n,type:l==="message"?"textarea":"text",label:p}),i=[o("name","Full name"),o("email","Email"),o("company","Company"),{id:"country",name:"Country",pageId:n,type:"select",label:"Country",options:["United Kingdom","Germany","Japan","United States","Brazil"]},{id:"role-individual",name:"Role: Individual",pageId:n,type:"radio",label:"Role: Individual"},{id:"role-team",name:"Role: Team",pageId:n,type:"radio",label:"Role: Team"},{id:"role-student",name:"Role: Student",pageId:n,type:"radio",label:"Role: Student"},{id:"interests-updates",name:"Interests: Product updates",pageId:n,type:"checkbox",label:"Interests: Product updates"},{id:"interests-research",name:"Interests: Research",pageId:n,type:"checkbox",label:"Interests: Research"},o("message","Message"),o("signature","Signature"),o("date","Date"),{id:"consent",name:"Consent",pageId:n,type:"checkbox",label:"Consent"}];return{id:v("doc"),name:"pdfcraft-showcase.pdf",pages:e,comments:a,bookmarks:s,fields:i,values:{name:"Ada Lovelace",email:"ada@example.com",company:"Analytical Engines",country:"United Kingdom","role-individual":!0,"role-team":!1,"role-student":!1,"interests-updates":!0,"interests-research":!1,message:"Please keep the pull quote on page 1.",signature:"A. Lovelace",date:"2026-10-01",consent:!0},meta:Ds,dirty:!1}}function Fs(){const e=[N("checklist",{label:"1"}),N("invoice",{label:"2"}),N("terms",{label:"3"}),N("grid",{label:"4"})],t=a=>e.find(s=>s.kind===a).id;return{id:v("doc"),name:"field-notes.pdf",pages:e,comments:[U({...Ke,pageId:t("checklist"),kind:"note",date:"2026-10-02 09:12",body:"Tick the boxes before the press check; everything after is a follow-up."})],bookmarks:[{id:v("bm"),title:"Site checklist",pageId:t("checklist"),depth:0},{id:v("bm"),title:"Invoice 2026-114",pageId:t("invoice"),depth:0},{id:v("bm"),title:"Terms & signature",pageId:t("terms"),depth:0},{id:v("bm"),title:"Appendix: work grid",pageId:t("grid"),depth:0}],fields:[],values:{},meta:{title:"field-notes",author:"PdfCraft Studio",subject:"Checklist, invoice and signature for the print run",keywords:"checklist, invoice, print"},dirty:!1}}function Ns(e,t={}){return{...e,id:v("doc"),pages:e.pages.map(a=>({...a})),comments:e.comments.map(a=>({...a,replies:a.replies.map(s=>({...s}))})),bookmarks:e.bookmarks.map(a=>({...a})),fields:e.fields.map(a=>({...a})),values:{...e.values},meta:{...e.meta},...t}}function Oe(e){return e.blank?"—":e.label||"—"}function Ma(e,t){const a=[0,90,180,270],s=a.indexOf(e.rotation);e.rotation=a[(s+t+4)%4]}const pe=54,Wt=10.5,Os=15,Kt=20,Hs=24,Yt=10,qs=14,Ea=8.5,zs=36,sa=612,na=792,Bs="0.12 0.12 0.14",_s="0.42 0.42 0.46",js="0.78 0.78 0.80",Vs="0.45 0.45 0.49",Us="0.11 0.10 0.13",Gs="0.96 0.94 0.90",Ws="0.72 0.70 0.74",Ks="0.38 0.37 0.42",Ys="0.62 0.60 0.64",Zs=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],Js=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],Qs=new Map([[160," "],[173,""],[8199," "],[8200," "],[8201," "],[8202," "],[8203,""],[8204,""],[8205,""],[8232," "],[8233," "],[65279,""],[8208,"-"],[8209,"-"],[8210,"-"],[8211,"-"],[8212,"-"],[8213,"-"],[8722,"-"],[8216,"'"],[8217,"'"],[8218,"'"],[8219,"'"],[8242,"'"],[8220,'"'],[8221,'"'],[8222,'"'],[8223,'"'],[8243,'"'],[8230,"..."],[8226,"*"],[183,"-"],[8592,"<-"],[8594,"->"],[8596,"<->"],[8804,"<="],[8805,">="],[8800,"!="],[8734,"infinity"],[64257,"fi"],[64258,"fl"]]);function La(e){return e===90||e===180||e===270?e:0}function mt(e,t){return Number.isFinite(e)&&e>0?e:t}function G(e){return Number.isFinite(e)?String(Math.round(e*1e3)/1e3):"0"}function ve(e){let t="";for(const a of e){const s=a.codePointAt(0)??0;if(s===9||s===10||s===13){t+=" ";continue}if(s<32||s>=127&&s<=159)continue;const n=Qs.get(s);if(n!==void 0){t+=n;continue}t+=s<=255?a:"?"}return t}function Re(e){return e.replace(/[\\()]/g,t=>`\\${t}`)}function bt(e,t,a){const s=a?Js:Zs;let n=0;for(let o=0;o<e.length;o+=1){const i=e.charCodeAt(o);n+=i>=32&&i<=126?s[i-32]:556}return n/1e3*t}function Xs(e,t,a,s){const n=[];let o="";for(const i of e){const l=o+i;o.length>0&&bt(l,t,a)>s?(n.push(o),o=i):o=l}return o.length>0&&n.push(o),n}function Zt(e,t,a,s){const n=e.split(/\s+/).filter(l=>l.length>0),o=[];let i="";for(const l of n){const p=i.length===0?l:`${i} ${l}`;if(bt(p,t,a)<=s){i=p;continue}if(i.length>0&&o.push(i),bt(l,t,a)>s){const r=Xs(l,t,a,s);for(let c=0;c<r.length-1;c+=1)o.push(r[c]);i=r[r.length-1]??""}else i=l}return i.length>0&&o.push(i),o.length===0&&o.push(""),o}function ht(e,t,a,s){return["BT",`/${s.font} ${G(s.size)} Tf`,`${s.color} rg`,`1 0 0 1 ${G(t)} ${G(a)} Tm`,`(${Re(e)}) Tj`,"ET"].join(`
`)}function en(e,t,a,s){return[`${s} RG`,"0.6 w",`${G(e)} ${G(a)} m`,`${G(t)} ${G(a)} l`,"S"].join(`
`)}function tn(e,t,a){switch(e){case 90:return`0 1 -1 0 ${G(t)} 0 cm`;case 180:return`-1 0 0 -1 ${G(t)} ${G(a)} cm`;case 270:return`0 -1 1 0 0 ${G(a)} cm`;default:return""}}function an(e,t){const a=La(e.rotation),s=mt(e.widthPt,sa),n=mt(e.heightPt,na),o=a===90||a===270,i=o?n:s,l=o?s:n,p=Math.max(60,i-pe*2),r=e.dark===!0,c=r?Gs:Bs,g=r?Ws:_s,b=["q"],k=tn(a,s,n);k.length>0&&b.push(k),r&&b.push(`${Us} rg`,`0 0 ${G(i)} ${G(l)} re`,"f");let m=l-pe;const h=e.title??"",T=e.subtitle??"",V=h.length>0,R=T.length>0;if(V)for(const ce of Zt(ve(h),Kt,!0,p))ce.length>0&&b.push(ht(ce,pe,m-Kt*.78,{size:Kt,font:"F2",color:c})),m-=Hs;if(R)for(const ce of Zt(ve(T),Yt,!1,p))ce.length>0&&b.push(ht(ce,pe,m-Yt*.78,{size:Yt,font:"F1",color:g})),m-=qs;(V||R)&&(m-=8,b.push(en(pe,pe+p,m,r?Ks:js)),m-=16);let be=m-Wt*.78;const Vt=e.lines.flatMap(ce=>ce.split(/\r\n|[\r\n]/));for(const ce of Vt){const ms=Zt(ve(ce),Wt,!1,p);for(const va of ms){if(be<pe)break;va.length>0&&b.push(ht(va,pe,be,{size:Wt,font:"F1",color:c})),be-=Os}if(be<pe)break}const Ve=String(t),gs=bt(Ve,Ea,!1);return b.push(ht(Ve,(i-gs)/2,zs,{size:Ea,font:"F1",color:r?Ys:Vs})),b.push("Q"),Aa(`${b.join(`
`)}
`)}function Aa(e){const t=new Uint8Array(e.length);for(let a=0;a<e.length;a+=1)t[a]=e.charCodeAt(a)&255;return t}function sn(){return{widthPt:sa,heightPt:na,rotation:0,lines:[]}}function nn(e,t){const a=new Uint8Array(t);let s=0;for(const n of e)a.set(n,s),s+=n.length;return a}function on(e){return String(e).padStart(10,"0")}function rn(e,t){const a=e.length>0?e:[sn()],s=a.length,n=6,o=a.map((m,h)=>`${n+h*2} 0 R`).join(" "),i=[],l=[];let p=0;const r=m=>{const h=typeof m=="string"?Aa(m):m;i.push(h),p+=h.length},c=m=>{l[m]=p,r(`${m} 0 obj
`)},g=()=>{r(`endobj
`)};r(`%PDF-1.4
`),r(`%âãÏÓ
`),c(1),r(`<< /Type /Catalog /Pages 2 0 R >>
`),g(),c(2),r(`<< /Type /Pages /Kids [ ${o} ] /Count ${s} >>
`),g(),c(3),r("<<"),r(` /Title (${Re(ve(t.title))})`),r(` /Author (${Re(ve(t.author))})`),r(` /Subject (${Re(ve(t.subject))})`),r(` /Keywords (${Re(ve(t.keywords))})`),r(` /Producer (${Re(ve("PdfCraft (LiteGUI demo)"))})`),r(" /Creator (PdfCraft)"),r(` /CreationDate (${ln(new Date)})`),r(` >>
`),g(),c(4),r(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>
`),g(),c(5),r(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>
`),g();for(let m=0;m<a.length;m+=1){const h=a[m],T=n+m*2,V=T+1,R=La(h.rotation),be=mt(h.widthPt,sa),Vt=mt(h.heightPt,na),Ve=an(h,m+1);c(T),r("<< /Type /Page"),r(" /Parent 2 0 R"),r(` /MediaBox [0 0 ${G(be)} ${G(Vt)}]`),r(" /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /ProcSet [/PDF /Text] >>"),r(` /Contents ${V} 0 R`),R!==0&&r(` /Rotate ${R}`),r(` >>
`),g(),c(V),r(`<< /Length ${Ve.length} >>
stream
`),r(Ve),r(`endstream
`),g()}const b=n+a.length*2-1,k=p;r(`xref
`),r(`0 ${b+1}
`),r(`0000000000 65535 f 
`);for(let m=1;m<=b;m+=1)r(`${on(l[m]??0)} 00000 n 
`);return r(`trailer
`),r(`<< /Size ${b+1} /Root 1 0 R /Info 3 0 R >>
`),r(`startxref
`),r(`${k}
`),r(`%%EOF
`),nn(i,p)}function ln(e){const t=a=>String(a).padStart(2,"0");return`D:${e.getUTCFullYear()}${t(e.getUTCMonth()+1)}${t(e.getUTCDate())}${t(e.getUTCHours())}${t(e.getUTCMinutes())}${t(e.getUTCSeconds())}Z`}function cn(e,t){if(typeof document>"u"||typeof URL>"u")return;const a=new Uint8Array(t.byteLength);a.set(t);const s=new Blob([a],{type:"application/pdf"}),n=URL.createObjectURL(s),o=document.createElement("a");o.href=n,o.download=e.toLowerCase().endsWith(".pdf")?e:`${e}.pdf`,o.rel="noopener",o.style.display="none",document.body.appendChild(o),o.click(),o.remove(),setTimeout(()=>URL.revokeObjectURL(n),1e3)}const pn={logo:'<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v5h5"/><path d="M9 12h6M9 16h6"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',plus:'<path d="M12 4v16M4 12h16"/>',minus:'<path d="M4 12h16"/>',check:'<path d="M4 12.5l5 5L20 6.5"/>',"chevron-down":'<path d="M5 9l7 7 7-7"/>',"chevron-up":'<path d="M5 15l7-7 7 7"/>',"chevron-left":'<path d="M15 5l-7 7 7 7"/>',"chevron-right":'<path d="M9 5l7 7-7 7"/>',dots:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',cursor:'<path d="M5 2.5l13.5 10-6.2 1.2L8.9 20z" fill="currentColor" stroke="none"/>',hand:'<path d="M7 12V6.5a1.6 1.6 0 0 1 3.2 0V12m0-1.5V5a1.6 1.6 0 0 1 3.2 0v6m0-1.2V6.8a1.6 1.6 0 0 1 3.2 0V15a6 6 0 0 1-6 6h-.4a6 6 0 0 1-6-6v-3.4a1.6 1.6 0 0 1 3.2 0V13"/>',"text-select":'<path d="M8 4h8M12 4v16M8 20h8"/><path d="M3 7v10M21 7v10" opacity=".35"/>',snapshot:'<rect x="3" y="6.5" width="18" height="13.5" rx="2"/><circle cx="12" cy="13.2" r="3.4"/><path d="M8.4 6.5l1.5-2.5h4.2l1.5 2.5"/>',textbox:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9.5h8M12 9.5v6.5"/>',highlight:'<path d="M15 3.5l5.5 5.5-8.5 8.5H7l-3-3z"/><path d="M4.5 21.5H12"/>',ink:'<path d="M12 2.5l7.5 7.5-8.5 8.5H6l-2.5-2.5z"/><circle cx="13.4" cy="8.6" r="1.4"/>',eraser:'<path d="M9.5 20.5L3.6 14.6a2 2 0 0 1 0-2.8l8.1-8.1a2 2 0 0 1 2.8 0l5.8 5.8a2 2 0 0 1 0 2.8l-7.6 8.2z"/><path d="M7.8 8.9l7.3 7.3"/>',export:'<path d="M12 3v12M8 6.5l4-4 4 4M4 15v3a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-3"/>',sign:'<path d="M3 19.5c3.6-.4 5.5-2.6 7-6.4 1.6-4 2.7-7.6 5.2-7.6 2 0 2.6 2.4.7 4.3-2.4 2.4-5.7 1.5-8.6 3.8C5.2 15.5 4 18 3 19.5z"/><path d="M4 22h16"/>',edit:'<path d="M4 20h4L20.5 7.5 16.5 3.5 4 16z"/><path d="M14.5 5.5l4 4"/>',create:'<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v5h5"/><path d="M12 11.5v6M9 14.5h6"/>',combine:'<path d="M9 3h8l3 3v10H9z"/><path d="M3 8v11a2 2 0 0 0 2 2h9"/><path d="M13 8.5h4M13 12.5h4"/>',organize:'<rect x="3" y="3" width="7.2" height="7.2" rx="1"/><rect x="13.8" y="3" width="7.2" height="7.2" rx="1"/><rect x="3" y="13.8" width="7.2" height="7.2" rx="1"/><rect x="13.8" y="13.8" width="7.2" height="7.2" rx="1"/>',comment:'<path d="M20.5 11.6a8.3 8.3 0 0 1-8.3 8.3H8.5L3 22.5l1.6-5.1a8.3 8.3 0 1 1 15.9-5.8z"/>',scan:'<path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/><path d="M3 12h18"/>',protect:'<path d="M12 2.5l7.5 3v5.2c0 4.8-3.1 8.4-7.5 10.8-4.4-2.4-7.5-6-7.5-10.8V5.5z"/><path d="M9 12l2.2 2.2L15.5 10"/>',redact:'<rect x="3" y="6" width="18" height="4.5" rx="1" fill="currentColor" stroke="none"/><path d="M5 14.5h7M16 14.5h3M5 18.5h5M13 18.5h6"/>',compress:'<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>',form:'<rect x="3" y="3.5" width="18" height="17" rx="2"/><path d="M7 9h6M7 13h10M7 17h4"/>',stamp:'<path d="M9 3h6l-1.2 6.2H16a3 3 0 0 1 3 3v2.3H5v-2.3a3 3 0 0 1 3-3h2.2z"/><path d="M4 18.5h16V22H4z"/>',certificate:'<circle cx="12" cy="9" r="5.2"/><path d="M8.6 13.2L7 22l5-3 5 3-1.6-8.8"/>',more:'<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',pages:'<rect x="5" y="2.5" width="12" height="16" rx="1.2"/><path d="M19 6.5v14H9.5"/><path d="M8.5 7.5h5M8.5 11h5M8.5 14.5h3"/>',bookmarks:'<path d="M7 2.5h10a1 1 0 0 1 1 1V22l-6-4.2L6 22V3.5a1 1 0 0 1 1-1z"/>',layers:'<path d="M12 2.8l9.2 5-9.2 5-9.2-5z"/><path d="M2.8 12.4l9.2 5 9.2-5M2.8 17l9.2 5 9.2-5"/>',fields:'<rect x="3" y="4.5" width="18" height="6" rx="1.2"/><rect x="3" y="13.5" width="18" height="6" rx="1.2"/><path d="M7 7.5h4M7 16.5h7"/>',attachments:'<path d="M20 11.5l-8.6 8.6a5.2 5.2 0 0 1-7.4-7.4l9-9a3.6 3.6 0 0 1 5.1 5.1l-9 9a2 2 0 0 1-2.8-2.8l8.2-8.2"/>',pen:'<path d="M3 20.5c3.4-.8 5.2-2.6 6.8-6.6 1.5-3.9 2.8-8.4 5.7-8.4 2.2 0 2.8 2.6.8 4.6-2.6 2.6-6.2 1.7-9.3 4.2-2 1.7-3.1 4.2-4 6.2z"/><path d="M4 23h16"/>',sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7"/>',moon:'<path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5 8.8 8.8 0 1 0 20.5 14.6z"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 0 1 5.3.8c0 1.8-2.7 2.1-2.7 3.9"/><circle cx="12" cy="17.4" r="1" fill="currentColor" stroke="none"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 10.8V17"/><circle cx="12" cy="7.6" r="1" fill="currentColor" stroke="none"/>',discord:'<path d="M8.2 5.5A13 13 0 0 1 12 5a13 13 0 0 1 3.8.5c2 3 3.1 6.6 2.7 10.3a13 13 0 0 1-4 2l-.9-1.6a10 10 0 0 1-3.2 0L9.5 17.8a13 13 0 0 1-4-2C5.1 12.1 6.2 8.5 8.2 5.5z"/><circle cx="9.4" cy="11.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="11.8" r="1.1" fill="currentColor" stroke="none"/>',printer:'<path d="M6.5 8.5V3h11v5.5"/><rect x="3" y="8.5" width="18" height="8" rx="2"/><path d="M6.5 13.5h11V21h-11z"/>',save:'<path d="M4 4h12l4 4v12H4z"/><path d="M8 4v5.5h8V4M8 20v-6h8v6"/>',download:'<path d="M12 3v12M7 11l5 5 5-5M4 21h16"/>',undo:'<path d="M4 9h11a5.2 5.2 0 0 1 0 10.4H8"/><path d="M4 9l5-5M4 9l5 5"/>',redo:'<path d="M20 9H9a5.2 5.2 0 0 0 0 10.4h7"/><path d="M20 9l-5-5M20 9l-5 5"/>',trash:'<path d="M4 6h16M9.5 6V3h5v3M6 6l1 15h10l1-15"/><path d="M10 10.5v6.5M14 10.5v6.5"/>',rotate:'<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3.5v6h-6"/>',"rotate-ccw":'<path d="M3 12a9 9 0 1 0 2.6-6.4"/><path d="M3 3.5v6h6"/>',insert:'<rect x="4" y="3" width="12" height="17" rx="1.2"/><path d="M8 8.5h4M10 6.5v4M18 9h3v12H9"/>',duplicate:'<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M16 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2.5"/>',"move-left":'<path d="M20 12H4M10 6l-6 6 6 6"/>',"move-right":'<path d="M4 12h16M14 6l6 6-6 6"/>',fit:'<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none"/>',lock:'<rect x="5" y="10.5" width="14" height="10.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',unlock:'<rect x="5" y="10.5" width="14" height="10.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.6-1.6"/>',settings:'<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',keyboard:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M20 10h.01M6 13.5h.01M9.5 13.5h.01M13 13.5h.01M16.5 13.5h.01M20 13.5h.01M8 16.5h8"/>',eye:'<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',"eye-off":'<path d="M3 3l18 18"/><path d="M10.6 5.2A10.6 10.6 0 0 1 12 5c6.2 0 10 7 10 7a18 18 0 0 1-3.3 4.2M6.4 6.6C3.7 8.4 2 12 2 12s3.8 7 10 7a10.9 10.9 0 0 0 4.5-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',copy:'<rect x="9" y="9" width="11.5" height="11.5" rx="1.5"/><path d="M5 15V4.5h11"/>',link:'<path d="M10.5 13.5a4.6 4.6 0 0 0 6.5 0l2-2a4.6 4.6 0 0 0-6.5-6.5l-1 1"/><path d="M13.5 10.5a4.6 4.6 0 0 0-6.5 0l-2 2a4.6 4.6 0 0 0 6.5 6.5l1-1"/>',reply:'<path d="M9.5 6.5L3 12l6.5 5.5V14c6 0 9.5 2.2 11.5 7 0-8.4-3.6-12.5-11.5-12.5z"/>',send:'<path d="M3 11l18-8-8 18-2.2-7.8z"/>',folder:'<path d="M3 6h6.2l2 2.2H21V21H3z"/>',file:'<path d="M6 2h8l4 4v16H6z"/><path d="M14 2v5h5"/>',star:'<path d="M12 2.8l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.4l6.2-.9z"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.7 2.6 2.7 15.4 0 18M12 3c-2.7 2.6-2.7 15.4 0 18"/>',bookmark:'<path d="M7 2.5h10a1 1 0 0 1 1 1V22l-6-4.2L6 22V3.5a1 1 0 0 1 1-1z"/>'};function d(e,t=16,a=""){return`<svg class="pf-icon ${a}" viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pn[e]}</svg>`}const He=816,Je=1056;let Ia="PDFCRAFT SHOWCASE";function dn(e){return e.name.replace(/\.pdf$/i,"").replace(/[-_]+/g," ").toUpperCase()}function un(e){if(e.kind==="cover")return"";const t=e.section?`${e.label?`${e.label} · `:""}${e.section.toUpperCase()}`:"";return`<header class="pg-running"><span>${Ia}</span><span>${t}</span></header>`}function hn(e){return e.kind==="cover"?"":`<footer class="pg-foot"><span>${e.section}</span><span class="pg-folio">${e.label}</span></footer>`}function z(e,t,a=""){return`<div class="pg-sheet ${a}">${un(e)}<div class="pg-body">${t}</div>${hn(e)}</div>`}function fn(e,t,a,s){return`<li class="pg-toc-row">
    <span class="pg-toc-num">${e}</span>
    <span class="pg-toc-title">${t}<em>${a}</em></span>
    <span class="pg-toc-dots"></span>
    <span class="pg-toc-page">${s}</span>
  </li>`}function gn(){return`<div class="pg-cover">
    <div class="pg-cover-wash"></div>
    <svg class="pg-cover-sun" viewBox="0 0 400 300" aria-hidden="true">
      <defs>
        <radialGradient id="sunGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffb46a"/>
          <stop offset="55%" stop-color="#e2563c" stop-opacity=".72"/>
          <stop offset="100%" stop-color="#8d1e2b" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="waveGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ff8b5e"/>
          <stop offset="100%" stop-color="#7c1d38" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <circle cx="200" cy="150" r="120" fill="url(#sunGrad)"/>
      <circle cx="200" cy="150" r="62" fill="#ffcf9a" opacity=".22"/>
      <path d="M0 208C58 196 92 214 148 206s96-18 152-6 80 2 100-4v104H0z" fill="url(#waveGrad)"/>
    </svg>
    <div class="pg-cover-grain"></div>
    <div class="pg-cover-top">
      <span class="pg-cover-mark">◼ PDFCRAFT</span>
      <span>SPECIMEN 01 · 2026</span>
    </div>
    <div class="pg-cover-copy">
      <span class="pg-cover-kicker">A DOCUMENT TO OPEN AFTER EVERY CHANGE</span>
      <h1 class="pg-cover-title">PdfCraft<br/><em>Showcase</em></h1>
      <p class="pg-cover-sub">A tour of the page, glyph by glyph.</p>
      <div class="pg-cover-meta">
        <span>13 pages</span><span>14 annotations</span><span>13 form fields</span>
      </div>
    </div>
    <div class="pg-cover-foot">
      <span>Open-source PDF toolkit for the web</span>
      <span>US Letter · 8.5 × 11 in</span>
    </div>
  </div>`}function mn(e){const a=`
    <div class="pg-contents-head">
      <span class="pg-kicker">FRONT MATTER</span>
      <h2 class="pg-display">Contents</h2>
      <p class="pg-standfirst">Eleven specimens, one working document. The page numbers follow the
      document's own labels: front matter in roman numerals, then the chapters.</p>
    </div>
    <ol class="pg-toc">
      ${[["00","Why a specimen?","A short defence of looking closely","ii"],["01","Setting Text","Columns, drop caps and hyphenation","1"],["02","OpenType Features","Ligatures, figures and alternates","2"],["03","Expressive Type","Layered, clipped and outlined words","3"],["04","Scripts of the World","Twelve writing systems on one page","4"],["05","Mathematics","Formulae set in the same body face","5"],["06","Vector Graphics","Colour, gradient and geometry","6"],["07","Data & Tables","Charts, rules and tabular figures","7"],["08","Code & Images","A listing and a generated texture","8"],["09","Review & Markup","Highlights, notes and stamps","9"],["10","Interactive Form","Thirteen fields, drawn as authored","10"]].map(s=>fn(s[0],s[1],s[2],s[3])).join("")}
    </ol>
    <aside class="pg-pullbox">
      <span class="pg-pullbox-label">HOW TO READ THIS FILE</span>
      <p>Every page is generated in the browser from a small layout model: text, rules, tables and
      vector art. Nothing here is an image of a page — zoom in and the type stays sharp.</p>
    </aside>`;return z(e,a,"pg-contents")}function bn(e){const a=`
    <span class="pg-kicker">FOREWORD</span>
    <h2 class="pg-display">Why a <em>specimen</em>?</h2>
    <p class="pg-lede">A PDF is judged in the second second. The page appears, and either the
    letters sit on it the way the author intended or they do not.</p>
    <div class="pg-two-col pg-foreword-cols">
      <p class="pg-para"><span class="pg-smallcap">T</span>his document collects those promises in one
      place. It was written for the people who build the workbench, as a single file to open after
      every change: if all of it still looks right, the change is probably safe. It is also, we hope,
      pleasant to read on its own.</p>
      <p class="pg-para">Nothing here is exotic. Each feature is something ordinary documents use every
      day — an invoice with a form field, a contract with a comment in the margin, a report with a
      chart. What is unusual is only that they are all together, and that each page says plainly what
      it is testing.</p>
      <p class="pg-para">The layout is authored in HTML and printed by a browser; the interactive
      parts are then written into the file by hand. That split mirrors the real world, where most PDFs
      are produced by one program and amended by several others.</p>
      <p class="pg-para">Read it as a checklist rather than a manifesto. Every kerning pair is a small
      promise the file makes to the reader, and the renderer is what keeps it.</p>
    </div>
    <p class="pg-signature">The PdfCraft contributors</p>
    <div class="pg-families">
      <div class="pg-families-head"><span>THE FAMILIES IN THIS SPECIMEN</span><span>ROLE</span></div>
      <div class="pg-family-grid">
        <div class="pg-family"><span class="pg-family-sample">Aa</span><em>Display</em><small>Headings only</small></div>
        <div class="pg-family"><span class="pg-family-sample">Ag</span><em>Text</em><small>Body copy</small></div>
        <div class="pg-family"><span class="pg-family-sample is-sans">Ag</span><em>Labels</em><small>Captions</small></div>
        <div class="pg-family"><span class="pg-family-sample is-mono">{ }</span><em>Code</em><small>Listings</small></div>
        <div class="pg-family"><span class="pg-family-sample is-italic">Cg</span><em>Script</em><small>Signatures</small></div>
        <div class="pg-family"><span class="pg-family-sample">∑</span><em>Math</em><small>Formulae</small></div>
      </div>
    </div>
    <div class="pg-tracking">
      <div class="pg-tracking-head"><span>TRACKING, FROM TIGHT TO AIRY</span><span>VALUE</span></div>
      ${[["-40","tight","-.012em"],["0","normal","0"],["+120","open",".05em"],["+300","airy",".14em"]].map(([s,n,o])=>`<div class="pg-tracking-row">
            <span class="pg-tracking-sample" style="letter-spacing:${o}">MEASURE TWICE, SET ONCE</span>
            <span class="pg-tracking-value">${s} <em>${n}</em></span>
          </div>`).join("")}
    </div>`;return z(e,a,"pg-foreword")}function vn(e){return z(e,`
    <span class="pg-kicker">CHAPTER ONE</span>
    <h2 class="pg-display">Setting <em>Text</em></h2>
    <p class="pg-standfirst">Two justified columns with automatic hyphenation, old-style figures and
    a drop cap — the everyday machinery of a well-made page.</p>
    <div class="pg-two-col pg-chapter-cols">
      <p class="pg-para pg-dropcap"><span class="pg-dropcap-letter">L</span>ong before there were
      screens, a page of type was a negotiation between the width of a column and the length of the
      words that had to fill it. The compositor adjusted spaces, divided a word at a sensible syllable,
      and occasionally rewrote a line so the paragraph would lie flat. Justified text asks for exactly
      that care.</p>
      <p class="pg-para">A PDF does not reflow. Every glyph has already been placed by the program that
      wrote the file, and the reader's job is to reproduce those positions faithfully at any zoom.
      Hyphenation is where browsers and word processors differ most; the composer consults a
      dictionary, divides at a natural break, and leaves the rest of the column alone.</p>
      <p class="pg-para">Columns introduce their own questions: where to break, whether a heading may
      sit at the foot of one, and how a quotation spanning both should interrupt the flow. Here the
      pull quote spans the full measure and the text resumes beneath it.</p>
      <p class="pg-para">Small text matters too. Notes and captions are often set at seven or eight
      points, where hinting, stem darkening and subpixel positioning decide whether a reader squints.
      The footnotes below are set at seven and a half and a half a point in the same face.</p>
    </div>
    <blockquote class="pg-pullquote">
      <p>“Good typography is noticed only when it is missing.”</p>
      <cite>A working maxim of the trade</cite>
    </blockquote>
    <div class="pg-two-col pg-chapter-tail">
      <p class="pg-para">Finally, notice the drop cap that opens this chapter. It is an ordinary
      letter, floated and enlarged, with the first line set in small capitals. A renderer needs to do
      nothing special for it, which is precisely the point: most typographic richness in a PDF is
      just careful placement of ordinary glyphs.</p>
      <p class="pg-para">The test is always the same: set the words, step back, and see whether the
      page reads as a single object or as a pile of boxes.</p>
    </div>
    <div class="pg-footnotes">
      <p><sup>1</sup> Word spacing in PDF is usually baked into glyph positions rather than expressed
      with the word-spacing operator, so readers rarely need to stretch anything themselves.</p>
      <p><sup>2</sup> In a PDF a ligature is a single glyph: text extraction relies on the font's
      ToUnicode map to recover the letters it represents.</p>
      <p><sup>3</sup> Try zooming to 400 percent here: well-rendered small text stays crisp.</p>
    </div>`,"pg-chapter")}function yn(e){const a=`
    <span class="pg-kicker">CHAPTER TWO</span>
    <h2 class="pg-display">OpenType <em>Features</em></h2>
    <p class="pg-standfirst">The text face is asked to do more than draw letters: it is asked to draw
    the right letters, in the right style, at the right size.</p>
    <div class="pg-feature-intro pg-two-col">
      <p class="pg-para">OpenType features are switches inside a font. A document that sets them
      explicitly gets the typography its author chose; a document that leaves them to defaults gets
      whatever the reader's engine decides. The difference is visible on any page with numbers in it.</p>
      <p class="pg-para">The table below is the working set for this specimen. Each sample is rendered
      in the same face at the same size, so only the feature changes.</p>
    </div>
    <table class="pg-feature-table">
      <thead><tr><th>Feature</th><th>Sample</th><th>Notes</th></tr></thead>
      <tbody>
        ${[["Ligatures",'<span class="pg-sample-lig">ffi · ffl · ff</span>',"Standard and discretionary"],["Small caps",'<span class="pg-sample-sc">Small caps in running text</span>',"With tracked settings"],["Old-style figures",'<span class="pg-sample-osf">0123456789</span>',"Text figures, proportional"],["Tabular figures",'<span class="pg-sample-tab">0123456789</span>',"Fixed advance width"],["Fractions",'<span class="pg-sample-frac">1⁄2 · 3⁄4 · 7⁄8</span>',"Case fractions"],["Superscript",'<span class="pg-sample-sup">x² + y³ = z⁴</span>',"Raised and reduced"],["Swashes",'<span class="pg-sample-swash">Q &amp; A</span>',"Decorative terminals"],["Stylistic sets",'<span class="pg-sample-alt">a · g · y</span>',"Single-storey alternates"]].map(([s,n,o])=>`<tr><td class="pg-feature-name">${s}</td><td>${n}</td><td class="pg-feature-note">${o}</td></tr>`).join("")}
      </tbody>
    </table>
    <div class="pg-two-col pg-feature-notes">
      <div class="pg-note-block">
        <span class="pg-note-label">THE FACE</span>
        <p>One text face, one display face and one mono. The specimen deliberately avoids a fourth,
        because most real documents cannot afford one.</p>
      </div>
      <div class="pg-note-block">
        <span class="pg-note-label">THE TEST</span>
        <p>Set the same paragraph twice, once with each figure style. If the columns shift, the face
        is not using tabular widths where it said it would.</p>
      </div>
    </div>
    <div class="pg-badge">13 OPENTYPE FEATURES ENABLED</div>`;return z(e,a,"pg-features")}function wn(e){return z(e,`
    <span class="pg-kicker">CHAPTER THREE</span>
    <h2 class="pg-display">Expressive <em>Type</em></h2>
    <p class="pg-standfirst">Four treatments of a single word, drawn with gradients, clipping paths,
    outlines and a little controlled excess.</p>
    <div class="pg-expressive-grid">
      <div class="pg-specimen">
        <div class="pg-specimen-art pg-art-layered"><span>Layered</span></div>
        <span class="pg-specimen-label">Layered</span>
        <span class="pg-specimen-note">Three offsets, multiply blend</span>
      </div>
      <div class="pg-specimen">
        <div class="pg-specimen-art pg-art-spectrum"><span>Spectrum</span></div>
        <span class="pg-specimen-label">Spectrum</span>
        <span class="pg-specimen-note">Four-stop gradient clip</span>
      </div>
      <div class="pg-specimen">
        <div class="pg-specimen-art pg-art-clip"><span>Clip</span></div>
        <span class="pg-specimen-label">Clip</span>
        <span class="pg-specimen-note">Ink inside the counters</span>
      </div>
      <div class="pg-specimen">
        <div class="pg-specimen-art pg-art-outline"><span>Outline</span></div>
        <span class="pg-specimen-label">Outline</span>
        <span class="pg-specimen-note">Hairline, no fill</span>
      </div>
    </div>
    <svg class="pg-wave" viewBox="0 0 700 90" aria-hidden="true">
      <defs>
        <linearGradient id="waveLine" x1="0" x2="1">
          <stop offset="0%" stop-color="#c2412d"/>
          <stop offset="50%" stop-color="#d9a24a"/>
          <stop offset="100%" stop-color="#3c6e9f"/>
        </linearGradient>
      </defs>
      <path d="M2 54C60 12 118 12 176 54s116 42 174 0 116-42 174 0 116 42 172 0" fill="none" stroke="url(#waveLine)" stroke-width="2.2"/>
      <path d="M2 66C60 24 118 24 176 66s116 42 174 0 116-42 174 0 116 42 172 0" fill="none" stroke="url(#waveLine)" stroke-width=".8" opacity=".45"/>
    </svg>
    <div class="pg-two-col pg-expressive-tail">
      <p class="pg-para">Display type is where a document shows off, and where a renderer is most
      likely to be caught out: clipped gradients, soft masks and transparency all have to survive the
      trip from editor to viewer.</p>
      <p class="pg-para">The rule here is simple. If a treatment cannot be described to a printer in one
      sentence, it is not ready for the page.</p>
    </div>
    <div class="pg-caption">Contrast is the engine of design. These four words are the same letters
    under four different constraints.</div>`,"pg-expressive")}const kn=[["Arabic","الجملة العربية","rtl","Noto Naskh"],["Hebrew","עברית היא יפה","rtl","Noto Serif Hebrew"],["Devanagari","देवनागरी लिपि","ltr","Noto Serif Devanagari"],["Thai","อักษรไทย","ltr","Noto Serif Thai"],["Greek","Ἑλληνικὴ γλῶσσα","ltr","Noto Serif Greek"],["Cyrillic","Кириллица","ltr","Noto Serif"],["Chinese","汉字排版","ltr","Noto Serif CJK"],["Korean","한글 조판","ltr","Noto Serif CJK"],["Armenian","Հայերեն","ltr","Noto Serif Armenian"],["Georgian","ქართული","ltr","Noto Serif Georgian"],["Tamil","தமிழ் எழுத்து","ltr","Noto Serif Tamil"],["Latin","Sphinx of black quartz","ltr","The text face"]];function xn(e){const t=`
    <span class="pg-kicker">CHAPTER THREE</span>
    <h2 class="pg-display">Scripts of the <em>World</em></h2>
    <p class="pg-standfirst">Twelve writing systems in one column measure, plus vertical Japanese in
    the margin — the page a rendering engine has to pass before it can be trusted.</p>
    <div class="pg-scripts-wrap">
      <div class="pg-scripts-grid">
        ${kn.map(([a,s,n,o])=>`<div class="pg-script-card">
            <span class="pg-script-name">${a}</span>
            <span class="pg-script-sample" dir="${n}" style="font-family:${o}, serif">${s}</span>
            <span class="pg-script-meta">${o}</span>
          </div>`).join("")}
      </div>
      <aside class="pg-vertical" lang="ja">縦組は右から左へ、行は上から下へ流れます。</aside>
    </div>
    <div class="pg-scripts-foot pg-two-col">
      <p class="pg-para">Complex scripts do not merely need the right glyphs; they need the right
      shaping. Arabic joins, Devanagari reorders, Thai stacks. A viewer that draws codepoints in order
      will look broken here, and the page will tell you at a glance.</p>
      <p class="pg-para">The vertical Japanese aside tests the other axis: line progression from top to
      bottom, columns advancing right to left, punctuation rotated or repositioned as the script
      requires.</p>
    </div>
    <div class="pg-caption">Sample strings are set in the matching Noto families where the system
    provides them; missing faces fall back to the nearest serif.</div>`;return z(e,t,"pg-scripts")}function $n(e){return z(e,`
    <span class="pg-kicker">CHAPTER THREE</span>
    <h2 class="pg-display">Mathe<em>matics</em></h2>
    <p class="pg-standfirst">A formula is a sentence with a different alphabet. Set it in the same
    body face, with the operators given room to breathe.</p>
    <div class="pg-equations">
      <div class="pg-equation">
        <span class="pg-eq-body">∫<sub>0</sub><sup>∞</sup> e<sup>−x²</sup> dx = √π⁄2</span>
        <span class="pg-eq-tag">(1)</span>
      </div>
      <div class="pg-equation">
        <span class="pg-eq-body">∑<sub>k=1</sub><sup>n</sup> k² = n(n+1)(2n+1)⁄6</span>
        <span class="pg-eq-tag">(2)</span>
      </div>
      <div class="pg-equation">
        <span class="pg-eq-body">A = <span class="pg-matrix">[ a b<br/>c d ]</span> , det A = ad − bc</span>
        <span class="pg-eq-tag">(3)</span>
      </div>
      <div class="pg-equation">
        <span class="pg-eq-body">f(x) = 1⁄(σ√2π) e<sup>−(x−μ)²⁄2σ²</sup></span>
        <span class="pg-eq-tag">(4)</span>
      </div>
    </div>
    <div class="pg-two-col pg-math-cols">
      <p class="pg-para">Inline mathematics is the harder test, because it has to sit on the same
      baseline as the surrounding prose without opening the leading. A well-set paragraph lets
      <span class="pg-inline-math">e<sup>iπ</sup> + 1 = 0</span> pass through it like any other
      phrase.</p>
      <p class="pg-para">Operators carry spacing the way words carry spaces: a little before and after
      a relation, none inside a function name, a little more around a sum. The table below records the
      settings this specimen uses.</p>
    </div>
    <table class="pg-op-table">
      <thead><tr><th>Element</th><th>Setting</th><th>Example</th></tr></thead>
      <tbody>
        <tr><td>Relation</td><td>4mu each side</td><td class="pg-op-sample">a = b</td></tr>
        <tr><td>Binary operator</td><td>3mu each side</td><td class="pg-op-sample">a + b</td></tr>
        <tr><td>Integral</td><td>2mu before the sign</td><td class="pg-op-sample">∫ f dx</td></tr>
        <tr><td>Limit</td><td>1mu, reduced 70%</td><td class="pg-op-sample">lim<sub>x→0</sub></td></tr>
        <tr><td>Fraction</td><td>Rule on the math axis</td><td class="pg-op-sample">a⁄b</td></tr>
      </tbody>
    </table>
    <blockquote class="pg-math-quote">“The integral sign is a long s. Everything else is convention.”</blockquote>
    <div class="pg-caption">Equations 1–4 are set from the same text face; the matrix is a table, not
    an image.</div>`,"pg-math")}function Mn(e){const a=`
    <span class="pg-kicker">CHAPTER THREE</span>
    <h2 class="pg-display">Vector <em>Graphics</em></h2>
    <p class="pg-standfirst">Shapes, gradients and colour chips: everything on this page is a path
    with a fill, not a photograph.</p>
    <div class="pg-vector-grid">
      <svg viewBox="0 0 340 220" aria-hidden="true">
        <defs>
          <linearGradient id="vgSky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f2c27b"/>
            <stop offset="45%" stop-color="#d96a52"/>
            <stop offset="100%" stop-color="#4e3f7b"/>
          </linearGradient>
          <radialGradient id="vgOrb" cx="42%" cy="38%" r="60%">
            <stop offset="0%" stop-color="#ffe6b8"/>
            <stop offset="55%" stop-color="#e8894f"/>
            <stop offset="100%" stop-color="#7d2f3d"/>
          </radialGradient>
        </defs>
        <rect width="340" height="220" rx="4" fill="url(#vgSky)"/>
        <circle cx="122" cy="92" r="58" fill="url(#vgOrb)"/>
        <circle cx="122" cy="92" r="30" fill="#f8d9a8" opacity=".3"/>
        <path d="M0 168c46-22 78-4 118 8s70 16 112-2 66-22 110-8v54H0z" fill="#2c2340" opacity=".82"/>
        <path d="M0 188c46-16 78 2 118 12s70 12 112-4 66-14 110-2v26H0z" fill="#191528"/>
        <g fill="none" stroke="#f4e4c8" stroke-width=".8" opacity=".5">
          <path d="M28 40l10-10M246 34l8-8M206 60l6-6M290 120l6-6"/>
        </g>
      </svg>
      <div class="pg-vector-side">
        <div class="pg-swatch-list">
          ${[["Vermilion","#c2412d","linear-gradient(135deg,#e06a4f,#9c2b22)"],["Ochre","#c89243","linear-gradient(135deg,#e3b96e,#a6772a)"],["Cobalt","#3c6e9f","linear-gradient(135deg,#6f9dc4,#2f5678)"],["Iris","#6b5a9e","linear-gradient(135deg,#9a8ac7,#4c3f7d)"]].map(([s,n,o])=>`<div class="pg-swatch">
                <span class="pg-swatch-chip" style="--sw:${o}"></span>
                <span class="pg-swatch-name">${s}<em>${n}</em></span>
              </div>`).join("")}
        </div>
        <div class="pg-vector-note">
          <span class="pg-note-label">GEOMETRY</span>
          <p>One circle, one horizon, four gradients. The picture is three paths and a little noise —
          which is exactly what a vector renderer should make cheap.</p>
        </div>
      </div>
    </div>
    <div class="pg-vector-strip">
      <svg viewBox="0 0 700 120" aria-hidden="true">
        <defs>
          <linearGradient id="vgRing" x1="0" x2="1">
            <stop offset="0%" stop-color="#c2412d"/>
            <stop offset="40%" stop-color="#d9a24a"/>
            <stop offset="100%" stop-color="#3c6e9f"/>
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#vgRing)" stroke-width="1.4">
          ${Array.from({length:11},(s,n)=>`<circle cx="84" cy="60" r="${8+n*5.4}" opacity="${.85-n*.05}"/>`).join("")}
        </g>
        <path d="M214 96c20-60 48-72 76-36s54 32 78-8 50-40 74 4 46 44 76 2" fill="none" stroke="#3b3831" stroke-width="1.2"/>
        <g transform="translate(556 20)">
          <path d="M34 0l10 24 26 2-20 17 6 26-22-14-22 14 6-26L-2 26l26-2z" fill="#e8dcc4" stroke="#3b3831" stroke-width="1"/>
        </g>
      </svg>
    </div>
    <div class="pg-caption">The colour chips are linear gradients with two stops; the rings show how
    hairline strokes behave at 200% zoom.</div>`;return z(e,a,"pg-vector")}function En(e){const t=[["Q1",48,"#c2412d"],["Q2",66,"#c89243"],["Q3",58,"#3c6e9f"],["Q4",82,"#6b5a9e"]],a=[["North","£182,400","£168,900","+8.0%"],["South","£146,200","£151,300","−3.4%"],["East","£98,750","£90,100","+9.6%"],["West","£121,300","£104,800","+15.7%"],["Online","£204,900","£176,500","+16.1%"],["Total","£753,550","£691,600","+8.9%"]],s=`
    <span class="pg-kicker">CHAPTER THREE</span>
    <h2 class="pg-display">Data &amp; <em>Tables</em></h2>
    <p class="pg-standfirst">Figures line up because the type says they should; charts read because
    the grid is quiet.</p>
    <div class="pg-charts">
      <figure class="pg-chart">
        <figcaption><span>REVENUE BY QUARTER</span><span>£ thousands</span></figcaption>
        <svg viewBox="0 0 320 170" aria-hidden="true">
          <g stroke="#d8d2c4" stroke-width="1">
            <path d="M26 20v120M26 140h276M26 110h276M26 80h276M26 50h276"/>
          </g>
          ${t.map(([n,o,i],l)=>`<g>
                <rect x="${52+l*64}" y="${140-o*1.4}" width="34" height="${o*1.4}" fill="${i}"/>
                <text x="${69+l*64}" y="156" text-anchor="middle" class="pg-chart-label">${n}</text>
                <text x="${69+l*64}" y="${132-o*1.4}" text-anchor="middle" class="pg-chart-value">${o}</text>
              </g>`).join("")}
        </svg>
      </figure>
      <figure class="pg-chart">
        <figcaption><span>MARGIN TREND</span><span>per cent</span></figcaption>
        <svg viewBox="0 0 320 170" aria-hidden="true">
          <g stroke="#d8d2c4" stroke-width="1">
            <path d="M26 20v120M26 140h276M26 110h276M26 80h276M26 50h276"/>
          </g>
          <path d="M26 122L78 108 130 118 182 84 234 66 286 44" fill="none" stroke="#c2412d" stroke-width="2"/>
          ${[122,108,118,84,66,44].map((n,o)=>`<circle cx="${26+o*52}" cy="${n}" r="3" fill="#c2412d"/>`).join("")}
          <path d="M26 128L78 120 130 112 182 104 234 88 286 76" fill="none" stroke="#3c6e9f" stroke-width="1.2" stroke-dasharray="4 3"/>
        </svg>
      </figure>
    </div>
    <table class="pg-data-table">
      <thead><tr><th>Region</th><th>2026</th><th>2025</th><th>Change</th></tr></thead>
      <tbody>
        ${a.map(n=>`<tr><td>${n[0]}</td><td>${n[1]}</td><td>${n[2]}</td><td class="pg-up">${n[3]}</td></tr>`).join("")}
      </tbody>
    </table>
    <p class="pg-table-note"><sup>4</sup> Q3 figures are provisional and include one late invoice;
    audited totals will differ by a small amount.</p>
    <div class="pg-caption">Tabular figures keep the decimal points in a column. Proportional figures
    would make the totals ragged.</div>`;return z(e,s,"pg-tables")}function Sn(e){return z(e,`
    <span class="pg-kicker">CHAPTER FOUR</span>
    <h2 class="pg-display">Code &amp; <em>Images</em></h2>
    <p class="pg-standfirst">A listing in a monospaced face, next to a texture generated at print
    resolution — two very different kinds of pixels on the same page.</p>
    <pre class="pg-code"><code><span class="c-key">const</span> page = <span class="c-var">doc</span>.<span class="c-fn">pages</span>[<span class="c-num">3</span>];

<span class="c-comment">// Content streams are just PDF operators.</span>
<span class="c-key">await</span> <span class="c-var">page</span>.<span class="c-fn">draw</span>({
  font: <span class="c-str">"/F1 11 Tf"</span>,
  leading: <span class="c-num">16</span>,
  colour: <span class="c-str">"0.16 0.14 0.12 rg"</span>,
  text: <span class="c-str">"Every glyph has already been placed."</span>
});

<span class="c-key">if</span> (<span class="c-var">zoom</span> &gt; <span class="c-num">400</span>) {
  <span class="c-var">renderer</span>.<span class="c-fn">switchToTiles</span>(); <span class="c-comment">// stay sharp</span>
}
</code></pre>
    <div class="pg-code-meta"><span>listing 1</span><span>TypeScript</span><span>8 lines</span></div>
    <div class="pg-image-block">
      <svg viewBox="0 0 700 220" aria-hidden="true">
        <defs>
          <filter id="pgNoise">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="4" seed="7"/>
            <feColorMatrix type="matrix" values="
              0.55 0.25 0.1 0 0.1
              0.18 0.42 0.2 0 0.08
              0.12 0.2 0.5 0 0.16
              0 0 0 0 1"/>
            <feComposite operator="in" in2="SourceGraphic"/>
          </filter>
          <linearGradient id="pgImgWash" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#3b4a63"/>
            <stop offset="100%" stop-color="#7b4a3c"/>
          </linearGradient>
        </defs>
        <rect width="700" height="220" fill="url(#pgImgWash)"/>
        <rect width="700" height="220" fill="#fff" filter="url(#pgNoise)" opacity=".9"/>
        <g fill="none" stroke="#f4e4c8" stroke-width=".7" opacity=".45">
          <path d="M0 168c70-28 130-10 190 10s150 22 226-8 190-24 284-2"/>
          <path d="M0 188c70-20 130-2 190 12s150 16 226-10 190-16 284 0"/>
        </g>
      </svg>
      <span class="pg-image-caption">Plate 1 — a Julia-set texture, generated for this page at
      600 dpi and embedded as a single image.</span>
    </div>
    <div class="pg-caption">Code is set in a mono face with syntax colour; the listing is selectable
    text, not a screenshot.</div>`,"pg-page-code")}function Tn(e){return z(e,`
    <div class="pg-draft" data-layer="draft">DRAFT</div>
    <span class="pg-kicker">CHAPTER FOUR</span>
    <h2 class="pg-display">Review &amp; <em>Markup</em></h2>
    <p class="pg-standfirst">Comments in the margin, a highlight on the sentence that matters, and a
    stamp that says the page is ready — or is not.</p>
    <div class="pg-two-col pg-markup-cols">
      <p class="pg-para">Pages come back from review covered in small signals. A <span class="pg-hl">highlight</span>
      marks a phrase to keep. A <span class="pg-ul">note</span> in the margin explains why. Sticky
      notes hold threaded discussions, and an ink sketch can say in one curve what a paragraph cannot.</p>
      <p class="pg-para">Annotations are objects in their own right. A renderer that draws them should
      also let the reader hide them, print them, or switch them off entirely — which is why this page
      carries an <span class="pg-hl">optional content layer</span> for the watermark and one for
      print-only notes.</p>
      <p class="pg-para">The stamp is the last thing an editor adds and the first thing a reader
      looks for.</p>
      <div class="pg-stamp">APPROVED</div>
      <div class="pg-margin-note pg-print-note" data-layer="notes">
        <span>PRINT-ONLY NOTE</span>
        <p>Trim marks are inside the bleed. Do not scale this page.</p>
      </div>
    </div>
    <div class="pg-markup-aside">
      <svg viewBox="0 0 220 120" class="pg-ink" aria-hidden="true">
        <path d="M18 84c24-40 46-46 62-22s28 30 50 6 38-28 54-6" fill="none" stroke="#3c6e9f" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M34 96c30-8 56-6 82 4s54 6 82-6" fill="none" stroke="#c2412d" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>
      </svg>
      <div class="pg-note-card">
        <span class="pg-note-author">Layout Editor</span>
        <p>“Keep the pull quote; the highlight is for the wording, not the type size.”</p>
        <span class="pg-note-date">30 Sep · 15:31</span>
      </div>
      <div class="pg-note-card pg-note-card-2">
        <span class="pg-note-author">Type Engine</span>
        <p>“Every glyph is an object. Annotations are objects too.”</p>
        <span class="pg-note-date">30 Sep · 15:39</span>
      </div>
    </div>
    <div class="pg-review-strip">
      <span class="pg-review-label">REVIEW CHECKS</span>
      <div><em>✓</em> Highlighter anchors to the phrase</div>
      <div><em>✓</em> Replies keep their thread</div>
      <div><em>✓</em> Stamps print with the page</div>
    </div>
    <div class="pg-markup-foot pg-two-col">
      <p class="pg-para">Please cite a source for this claim. This sentence deliberately carries an
      underline comment rather than a highlight, to show that both anchors survive a re-render.</p>
      <p class="pg-para">When the page is saved, these annotations are written into the file as
      separate objects, keeping their replies, status and author information intact.</p>
    </div>`,"pg-markup")}function Ge(e,t,a=""){return`<input class="pg-input" data-field="${e}" type="text" value="${Jt(t)}" placeholder="${Jt(a)}" />`}function Jt(e){return e.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;")}function Cn(e,t){const a=t.values,s=l=>typeof a[l]=="string"?a[l]:"",n=l=>a[l]===!0?" checked":"",o=["United Kingdom","Germany","Japan","United States","Brazil"],i=`
    <span class="pg-kicker">CHAPTER FOUR</span>
    <h2 class="pg-display">Interactive <em>Form</em></h2>
    <p class="pg-standfirst">Thirteen fields, drawn the way their author designed them: typing,
    choosing, ticking and signing all happen on the page.</p>
    <form class="pg-form" autocomplete="off" onsubmit="return false">
      <div class="pg-form-row">
        <label class="pg-label">FULL NAME ${Ge("name",s("name"))}</label>
        <label class="pg-label">EMAIL ${Ge("email",s("email"))}</label>
      </div>
      <div class="pg-form-row">
        <label class="pg-label">COMPANY ${Ge("company",s("company"))}</label>
        <label class="pg-label">COUNTRY
          <select class="pg-input pg-select" data-field="country">
            ${o.map(l=>`<option${l===s("country")?" selected":""}>${l}</option>`).join("")}
          </select>
        </label>
      </div>
      <fieldset class="pg-fieldset">
        <legend class="pg-label">ROLE</legend>
        <div class="pg-options">
          ${["Individual","Team","Student"].map(l=>`<label class="pg-check"><input type="radio" name="role" data-field="role-${l.toLowerCase()}"${n(`role-${l.toLowerCase()}`)} /> ${l}</label>`).join("")}
        </div>
      </fieldset>
      <fieldset class="pg-fieldset">
        <legend class="pg-label">INTERESTS</legend>
        <div class="pg-options">
          <label class="pg-check"><input type="checkbox" data-field="interests-updates"${n("interests-updates")} /> Product updates</label>
          <label class="pg-check"><input type="checkbox" data-field="interests-research"${n("interests-research")} /> Research</label>
          <label class="pg-check"><input type="checkbox" data-field="consent"${n("consent")} /> I agree to the review terms</label>
        </div>
      </fieldset>
      <label class="pg-label pg-label-block">MESSAGE
        <textarea class="pg-input pg-textarea" data-field="message" rows="3">${Jt(s("message"))}</textarea>
      </label>
      <div class="pg-form-row pg-sign-row">
        <label class="pg-label pg-signature-label">SIGNATURE ${Ge("signature",s("signature"))}</label>
        <label class="pg-label">DATE ${Ge("date",s("date"))}</label>
      </div>
      <div class="pg-form-foot">13 fields · values saved with the document</div>
    </form>
    <div class="pg-form-notes pg-two-col">
      <p class="pg-para">A filled form is still a page of type. The values are stored per field, not
      flattened into the artwork, so a reader can tab through them and an editor can clear them.</p>
      <p class="pg-para">The signature field is plain text here; a real document would carry a
      signature dictionary and a certificate alongside it.</p>
    </div>
    <div class="pg-form-legend">
      <div><span class="pg-note-label">TEXT FIELDS</span><p>Four single-line fields and one multi-line
      message; every value stays with the document.</p></div>
      <div><span class="pg-note-label">CHOICES</span><p>One country list, a three-way role group and
      three checkboxes for interests and consent.</p></div>
      <div><span class="pg-note-label">SIGN-OFF</span><p>Signature and date complete the thirteen
      interactive fields on this page.</p></div>
    </div>`;return z(e,i,"pg-page-form")}function Ln(e){const a=`
    <span class="pg-kicker">FIELD NOTES 01</span>
    <h2 class="pg-display">Site <em>checklist</em></h2>
    <p class="pg-standfirst">A small working page: tick boxes, notes and the things that are easier to
    catch on paper than on screen.</p>
    <ul class="pg-checklist">
      ${[["Pages trimmed to 8.5 × 11 in",!0],["Bleed marks inside the trim",!0],["All twelve script samples present",!0],["Colour chips converted to CMYK",!1],["Invoice totals reconciled with Q3",!1],["Signature block checked by legal",!1]].map(([s,n])=>`<li class="pg-check-row${n?" done":""}"><span class="pg-check-box">${n?"✓":""}</span><span>${s}</span></li>`).join("")}
    </ul>
    <table class="pg-data-table pg-mini-table">
      <thead><tr><th>Item</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead>
      <tbody>
        <tr><td>Trim check</td><td>LE</td><td>2 Oct</td><td class="pg-up">Done</td></tr>
        <tr><td>Colour proof</td><td>RO</td><td>3 Oct</td><td>Waiting</td></tr>
        <tr><td>Signature</td><td>PR</td><td>4 Oct</td><td>Waiting</td></tr>
      </tbody>
    </table>
    <div class="pg-note-block">
      <span class="pg-note-label">PRESS NOTE</span>
      <p>Run the checklist twice: once against the digital proof, once against the printed sheet.
      Anything that only fails on paper is a plate problem, not a type problem.</p>
    </div>`;return z(e,a,"pg-notes-page")}function An(e){const a=`
    <span class="pg-kicker">FIELD NOTES 02</span>
    <h2 class="pg-display">Invoice <em>2026-114</em></h2>
    <div class="pg-invoice-meta">
      <div><span>BILLED TO</span><p>Northwind Press<br/>14 Foundry Lane<br/>Bristol BS1 4TR</p></div>
      <div><span>DETAILS</span><p>Issued 2 Oct 2026<br/>Due 30 days<br/>VAT GB 214 8870 11</p></div>
    </div>
    <table class="pg-data-table pg-invoice-table">
      <thead><tr><th>Description</th><th>Qty</th><th>Amount</th></tr></thead>
      <tbody>
        ${[["Layout composition","12 pages","£2,400"],["Type licensing review","1 day","£680"],["Figure preparation","18 figures","£1,120"],["Preflight & output","2 runs","£540"]].map(s=>`<tr><td>${s[0]}</td><td>${s[1]}</td><td>${s[2]}</td></tr>`).join("")}
      </tbody>
    </table>
    <div class="pg-invoice-totals">
      <div><span>Subtotal</span><span>£4,740</span></div>
      <div><span>VAT 20%</span><span>£948</span></div>
      <div class="pg-invoice-total"><span>Total due</span><span>£5,688</span></div>
    </div>
    <p class="pg-table-note">Payment to PdfCraft Studio, account 40-11-22 · 2188 4471. Please quote
    invoice 2026-114.</p>
    <div class="pg-caption">An invoice is a table with a header and a total. Tabular figures make it
    read at a glance.</div>`;return z(e,a,"pg-invoice-page")}function In(e){return z(e,`
    <span class="pg-kicker">FIELD NOTES 03</span>
    <h2 class="pg-display">Terms &amp; <em>signature</em></h2>
    <p class="pg-standfirst">The page that turns a document into an agreement.</p>
    <ol class="pg-terms">
      <li><strong>Scope.</strong> The studio supplies composition, figure preparation and preflight for
      the pages listed in invoice 2026-114.</li>
      <li><strong>Approval.</strong> Two rounds of corrections are included. Further rounds are billed
      at the day rate.</li>
      <li><strong>Delivery.</strong> Final files are delivered as PDF/X-4 with fonts embedded and
      colour profiles attached.</li>
      <li><strong>Liability.</strong> The studio is not responsible for changes made after sign-off.</li>
    </ol>
    <div class="pg-signature-grid">
      <div class="pg-signature-box"><span>FOR NORTHWIND PRESS</span><div class="pg-sign-line"></div><em>Name &amp; date</em></div>
      <div class="pg-signature-box"><span>FOR PDFCRAFT STUDIO</span><div class="pg-sign-line pg-sign-ink">A. Lovelace</div><em>Name &amp; date</em></div>
    </div>
    <p class="pg-para">Signed copies should be returned as a searchable PDF, so the agreement can be
    found again without opening every file.</p>`,"pg-terms-page")}function Pn(e){return z(e,`
    <span class="pg-kicker">FIELD NOTES 04</span>
    <h2 class="pg-display">Appendix: <em>work grid</em></h2>
    <p class="pg-standfirst">A page of graph paper, because some problems still want a pencil.</p>
    <div class="pg-graph"></div>
    <div class="pg-graph-notes">
      <div><span>COLUMNS</span><strong>12</strong></div>
      <div><span>GUTTER</span><strong>4 mm</strong></div>
      <div><span>BASELINE</span><strong>8 pt</strong></div>
      <div><span>MARGIN</span><strong>18 mm</strong></div>
    </div>`,"pg-grid-page")}function oa(e,t){if(Ia=dn(t),e.blank)return'<div class="pg-sheet pg-blank"><div class="pg-body"><span class="pg-blank-label">BLANK PAGE</span></div></div>';switch(e.kind){case"cover":return gn();case"contents":return mn(e);case"foreword":return bn(e);case"chapter":return vn(e);case"features":return yn(e);case"expressive":return wn(e);case"scripts":return xn(e);case"math":return $n(e);case"vector":return Mn(e);case"tables":return En(e);case"code":return Sn(e);case"markup":return Tn(e);case"form":return Cn(e,t);case"checklist":return Ln(e);case"invoice":return An(e);case"terms":return In(e);case"grid":return Pn(e);default:return z(e,`<h2 class="pg-display">${e.title}</h2>`)}}const Rn="script, style, svg, textarea, input, select, mark.pf-hit, .pg-annot",Dn="p, li, td, th, h1, h2, h3, blockquote, figcaption, .pg-caption, .pg-label, .pg-script-sample";function Pa(e){const t=document.createTreeWalker(e,NodeFilter.SHOW_TEXT,{acceptNode:o=>{const i=o,l=i.parentElement;return!l||l.closest(Rn)||!i.data.trim()?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}}),a=[];let s=0,n=t.nextNode();for(;n;){const o=n;a.push({node:o,start:s,end:s+o.data.length}),s+=o.data.length,n=t.nextNode()}return a}function Fn(e,t){const s=((e.closest(Dn)??e).textContent??"").replace(/\s+/g," ").trim(),n=s.toLowerCase().indexOf(t.toLowerCase()),o=Math.max(0,n-42),i=Math.min(s.length,n+t.length+58);return`${o>0?"…":""}${s.slice(o,i)}${i<s.length?"…":""}`}function Nn(e,t,a,s,n){var p;const o=e.querySelector(".pg-body");if(!o||!s.trim())return;const i=s.toLowerCase(),l=Pa(o).map(r=>r.node);for(const r of l){const c=r.data.toLowerCase();let g=c.indexOf(i);if(g===-1)continue;const b=document.createDocumentFragment();let k=0;for(;g!==-1;){g>k&&b.appendChild(document.createTextNode(r.data.slice(k,g)));const m=document.createElement("mark");m.className="pf-hit",m.textContent=r.data.slice(g,g+i.length),b.appendChild(m),n.push({pageId:t,pageIndex:a,mark:m,snippet:Fn(r.parentElement??o,s),order:n.length}),k=g+i.length,g=c.indexOf(i,k)}k<r.data.length&&b.appendChild(document.createTextNode(r.data.slice(k))),(p=r.parentNode)==null||p.replaceChild(b,r)}}function Ra(e){const t=Array.from(e.querySelectorAll("mark.pf-hit")),a=new Set;for(const s of t){const n=s.parentNode;n&&(a.add(n),n.replaceChild(document.createTextNode(s.textContent??""),s))}for(const s of a)s.normalize()}function Da(e){e.querySelectorAll("mark.pf-hit.is-current").forEach(t=>t.classList.remove("is-current"))}function St(e){e.scrollIntoView({behavior:"smooth",block:"center",inline:"center"}),e.classList.add("is-current"),window.setTimeout(()=>e.classList.remove("is-current"),1800)}function On(e){const t=[],a=[];let s=!1;for(const n of e){const o=n.node.data;for(let i=0;i<o.length;i+=1){const l=o[i],p=n.start+i;if(/\s/.test(l)){s=t.length>0;continue}s&&(t.push(" "),a.push(p),s=!1),t.push(l.toLowerCase()),a.push(p)}}return{text:t.join(""),map:a,entries:e}}function Hn(e,t,a,s,n){const o=[];for(const i of e.entries){const l=Math.max(t,i.start)-i.start,p=Math.min(a,i.end)-i.start;if(p<=0||l>=i.end-i.start)continue;const r=i.node;if(!r.parentNode)continue;const c=r.data,g=c.slice(0,l),b=c.slice(l,p),k=c.slice(p),m=document.createElement("span");m.className=`pg-annot ${s}`,m.dataset.commentId=n,m.textContent=b;const h=document.createDocumentFragment();g&&h.appendChild(document.createTextNode(g)),h.appendChild(m),k&&h.appendChild(document.createTextNode(k)),r.parentNode.replaceChild(h,r),o.push(m)}return o}function qn(e,t,a,s){const n=e.querySelector(".pg-body");if(!n)return null;const o=On(Pa(n)),i=t.replace(/\s+/g," ").trim().toLowerCase();if(!i)return null;const l=o.text.indexOf(i);if(l===-1)return null;const p=o.map[l],r=o.map[l+i.length-1]+1;return Hn(o,p,r,s,a)[0]??null}function zn(){const e=window.getSelection();if(!e||e.isCollapsed||!e.rangeCount)return null;const t=e.toString().replace(/\s+/g," ").trim();if(t.length<2)return null;const s=e.getRangeAt(0).commonAncestorContainer,n=s.nodeType===Node.ELEMENT_NODE?s:s.parentElement,o=n==null?void 0:n.closest(".pf-page-wrap"),i=o==null?void 0:o.dataset.pageId;return!i||n!=null&&n.closest("input, textarea, select, .pf-org-card")?null:{text:t,pageId:i}}function M(e,t=document){const a=t.querySelector(e);if(!a)throw new Error(`Missing element: ${e}`);return a}function w(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function Bn(e,t){let a=0;return(...s)=>{window.clearTimeout(a),a=window.setTimeout(()=>e(...s),t)}}function Fa(){const e=new Date,t=a=>String(a).padStart(2,"0");return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())} ${t(e.getHours())}:${t(e.getMinutes())}`}function Sa(e){const t=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(e);if(!t)return e;const s=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(t[2])-1]??t[2];return`${Number(t[3])} ${s} · ${t[4]}:${t[5]}`}let ne=null,F=null;function it(){ne==null||ne.close(),ne=null,F==null||F.classList.remove("is-open"),F=null}function Na(e){return e.map(t=>({label:t.label,shortcut:t.shortcut,hint:t.hint,checked:t.checked,disabled:t.disabled,separator:t.separator,icon:t.icon,action:t.action}))}function Qe(e,t,a,s){it();const n=new Et(Na(a),{className:"pf-popup-menu",placement:"bottom-start"});n.on("close",()=>{ne===n&&(ne=null),F==null||F.classList.remove("is-open"),F=null}),n.open({x:e,y:t}),ne=n,F=s??null,F==null||F.classList.add("is-open")}function _n(e,t,a="left"){e.getBoundingClientRect(),it();const s=new Et(Na(t),{className:"pf-popup-menu",placement:a==="left"?"bottom-start":"bottom-end"});s.on("close",()=>{ne===s&&(ne=null),F==null||F.classList.remove("is-open"),F=null}),s.open(e),ne=s,F=e,F.classList.add("is-open")}function D(e){var i;it();const t=document.createElement("div");t.className="pf-overlay",t.innerHTML=`
    <div class="pf-dialog ${e.className??""}" role="dialog" aria-modal="true" aria-label="${w(e.title)}" style="width:${e.width??520}px">
      <header class="pf-dialog-head">
        <div>
          <h2>${w(e.title)}</h2>
          ${e.subtitle?`<p>${w(e.subtitle)}</p>`:""}
        </div>
        <button type="button" class="pf-icon-btn" data-dialog-close title="Close">${d("close",15)}</button>
      </header>
      <div class="pf-dialog-body">${e.body}</div>
      <footer class="pf-dialog-foot">${e.footer??""}</footer>
    </div>
  `,document.body.appendChild(t);let a=!1;const s=()=>{a||(a=!0,document.removeEventListener("keydown",n,!0),t.classList.add("is-closing"),window.setTimeout(()=>t.remove(),120))},n=l=>{l.key==="Escape"&&(l.preventDefault(),l.stopPropagation(),s())};document.addEventListener("keydown",n,!0),t.addEventListener("mousedown",l=>{l.target===t&&s()}),t.querySelectorAll("[data-dialog-close]").forEach(l=>l.addEventListener("click",s)),(i=e.onMount)==null||i.call(e,t,s);const o=t.querySelector("input, textarea, select, button:not([data-dialog-close])");return o==null||o.focus(),{root:t,close:s}}const jn=new Ps({placement:"bottom",duration:2600,className:"pf-toasts"});function y(e,t="info"){const a=document.createElement("span");a.className="pf-toast-body";const s=document.createElement("span");s.className="pf-toast-dot";const n=document.createElement("span");n.textContent=e,a.append(s,n),jn.show(a,{tone:t,duration:2600,className:"pf-toast"})}const Tt=[{id:"continuous",label:"Continuous",icon:"pages"},{id:"single",label:"Single page",icon:"file"},{id:"two",label:"Two-up",icon:"organize"}],Oa=[{id:"all",label:"All tools"},{id:"read",label:"Read"},{id:"edit",label:"Edit"},{id:"convert",label:"Convert"},{id:"esign",label:"E-Sign"}],Ha=[{id:"select",label:"Select",icon:"cursor",shortcut:"V"},{id:"hand",label:"Hand",icon:"hand",shortcut:"H"},{id:"text",label:"Select text",icon:"text-select",shortcut:"T"},{id:"snapshot",label:"Snapshot",icon:"snapshot",shortcut:"S"},{id:"textbox",label:"Text box",icon:"textbox",shortcut:"X"},{id:"highlight",label:"Highlight",icon:"highlight",shortcut:"U"},{id:"ink",label:"Draw",icon:"ink",shortcut:"D"},{id:"eraser",label:"Erase",icon:"eraser",shortcut:"E"}],qa=[{id:"comments",label:"Comments",icon:"comment"},{id:"pages",label:"Pages",icon:"pages"},{id:"bookmarks",label:"Bookmarks",icon:"bookmarks"},{id:"layers",label:"Layers",icon:"layers"},{id:"fields",label:"Fields",icon:"fields"},{id:"search",label:"Search",icon:"search"}],Vn=.18,Un=2.6,Gn="#c2412d",L=[Ca()];let _=0,ee="light",he="continuous",ft=null,gt=null,We=null,Ta=!0,W="all",Ae="select",C="comments",E=!0,de=!0,qe=!1,H=!1,u=0,re=.86,vt=!1,fe="",O=[],ie=-1,Fe=null,ke=!1,ue=!1,B=new Set,za=null,Ze=new Set,Te=null;const J=[],oe=[],Ce={draft:!0,notes:!1,annotations:!0},Qt=new Map,f=()=>L[_],ze=e=>f().pages.findIndex(t=>t.id===e);function P(e,t=0){const a=document.querySelector("#pf-hint");a&&(a.textContent=e,t>0&&window.setTimeout(()=>{const s=document.querySelector("#pf-hint");s&&s.textContent===e&&(s.textContent=ia())},t))}function ia(){return"Wheel to scroll · ⌘K for every tool · Select text on a page to comment"}function q(e=f()){e.dirty=!0,Lt()}function ra(e){return{docId:e.id,pages:e.pages.map(t=>({...t})),comments:e.comments.map(t=>({...t,replies:t.replies.map(a=>({...a}))})),bookmarks:e.bookmarks.map(t=>({...t})),fields:e.fields.map(t=>({...t})),values:{...e.values},meta:{...e.meta}}}function Ba(e,t){e.pages=t.pages.map(a=>({...a})),e.comments=t.comments.map(a=>({...a,replies:a.replies.map(s=>({...s}))})),e.bookmarks=t.bookmarks.map(a=>({...a})),e.fields=t.fields.map(a=>({...a})),e.values={...t.values},e.meta={...t.meta}}function Q(e){const t=f();J.push({label:e,time:Date.now(),snapshot:ra(t)}),J.length>80&&J.shift(),oe.length=0}function la(){const e=J.pop();if(!e){y("Nothing to undo");return}const t=L.find(s=>s.id===e.snapshot.docId);if(!t){y("That document is no longer open","warning");return}const a=L.indexOf(t);oe.push({label:e.label,time:Date.now(),snapshot:ra(t)}),_=a,Ba(t,e.snapshot),t.dirty=!0,u=Math.min(u,t.pages.length-1),le(),P(`Undo ${e.label}`,2400)}function ca(){const e=oe.pop();if(!e){y("Nothing to redo");return}const t=L.find(s=>s.id===e.snapshot.docId);if(!t)return;const a=L.indexOf(t);J.push({label:e.label,time:Date.now(),snapshot:ra(t)}),_=a,Ba(t,e.snapshot),t.dirty=!0,u=Math.min(u,t.pages.length-1),le(),P(`Redo ${e.label}`,2400)}const _a=document.querySelector("#app");if(!_a)throw new Error("#app missing");const Wn=new xs({parent:_a});Wn.root.innerHTML=`
  <div class="pf-app" id="pf-app">
    <header class="pf-titlebar">
      <div class="pf-traffic" aria-hidden="true">
        <span class="pf-light pf-light-close"></span>
        <span class="pf-light pf-light-min"></span>
        <span class="pf-light pf-light-max"></span>
      </div>
      <div class="pf-tabs" id="pf-tabs" role="tablist" aria-label="Open documents"></div>
      <button type="button" class="pf-open-tab" id="pf-open">${d("plus",12)} <span>Open</span></button>
      <div class="pf-title-actions">
        <button type="button" class="pf-icon-btn" id="pf-discord" title="ArtCraft community">${d("discord",16)}</button>
        <button type="button" class="pf-icon-btn" id="pf-help" title="Help and shortcuts">${d("help",16)}</button>
        <button type="button" class="pf-icon-btn" id="pf-theme" title="Toggle theme">${d("moon",16)}</button>
      </div>
    </header>

    <div class="pf-menubar">
      <button type="button" class="pf-menu-toggle" id="pf-menu">${d("menu",16)}<span>Menu</span></button>
      <nav class="pf-personas" id="pf-personas" aria-label="Workspaces"></nav>
      <button type="button" class="pf-cmdsearch" id="pf-cmdsearch">
        ${d("search",15)}
        <span class="pf-cmdsearch-label">Find tools and commands</span>
        <kbd>⌘K</kbd>
      </button>
      <div class="pf-menubar-actions">
        <button type="button" class="pf-icon-btn" id="pf-recents" title="Recent documents">${d("rotate-ccw",15)}</button>
        <button type="button" class="pf-icon-btn" id="pf-save" title="Save">${d("save",15)}</button>
        <button type="button" class="pf-icon-btn" id="pf-print" title="Print">${d("printer",15)}</button>
      </div>
    </div>

    <div class="pf-body">
      <aside class="pf-tools" id="pf-tools" aria-label="All tools"></aside>
      <div class="pf-rail" id="pf-tool-rail" aria-label="Document tools"></div>
      <main class="pf-stage" id="pf-stage">
        <div class="pf-banner" id="pf-banner"></div>
        <div class="pf-canvas" id="pf-canvas">
          <div class="pf-pages" id="pf-pages"></div>
        </div>
        <div class="pf-dock" id="pf-dock"></div>
        <div class="pf-findbar" id="pf-findbar" hidden>
          ${d("search",14)}
          <input id="pf-find-input" type="text" placeholder="Find in document" spellcheck="false" />
          <span class="pf-find-count" id="pf-find-count">0 / 0</span>
          <button type="button" class="pf-icon-btn" id="pf-find-prev" title="Previous match">${d("chevron-up",14)}</button>
          <button type="button" class="pf-icon-btn" id="pf-find-next" title="Next match">${d("chevron-down",14)}</button>
          <button type="button" class="pf-icon-btn" id="pf-find-close" title="Close find bar">${d("close",13)}</button>
        </div>
        <div class="pf-organizer" id="pf-organizer" hidden></div>
      </main>
      <aside class="pf-side" id="pf-side">
        <div class="pf-side-panel" id="pf-side-panel"></div>
        <div class="pf-side-rail" id="pf-side-rail" aria-label="Panels"></div>
      </aside>
    </div>

    <footer class="pf-status">
      <span class="pf-hint" id="pf-hint">${ia()}</span>
      <span class="pf-status-right" id="pf-status-right"></span>
    </footer>
  </div>
`;const pa=M("#pf-app"),ja=M("#pf-tabs"),Va=M("#pf-personas"),Ua=M("#pf-tools"),Ga=M("#pf-tool-rail"),Xt=M("#pf-stage"),K=M("#pf-canvas"),S=M("#pf-pages"),Ct=M("#pf-dock"),Ye=M("#pf-banner"),Ne=M("#pf-side-panel"),Wa=M("#pf-side-rail"),X=M("#pf-organizer"),rt=M("#pf-findbar"),Be=M("#pf-find-input"),Kn=M("#pf-find-count"),Yn=M("#pf-status-right");function j(){pa.className=["pf-app",ee==="dark"?"theme-dark":"",de?"":"tools-closed",E?"":"side-closed",W==="read"?"is-read":"",H?"is-organizing":"",ue?"show-fields":"",Ce.draft?"":"hide-draft",Ce.notes?"show-notes":"",Ce.annotations?"":"hide-annotations"].filter(Boolean).join(" "),S.className=`pf-pages mode-${he}`,document.documentElement.classList.toggle("theme-dark",ee==="dark");const e=document.querySelector("#pf-theme");e&&(e.innerHTML=d(ee==="dark"?"sun":"moon",16))}function Lt(){ja.innerHTML=L.map((e,t)=>`<div class="pf-tab${t===_?" is-active":""}" data-doc-index="${t}" role="tab" aria-selected="${t===_}">
        ${d("file",13)}
        <span class="pf-tab-name" title="${w(e.name)}">${w(e.name)}</span>
        ${e.dirty?'<span class="pf-tab-dot" title="Unsaved changes"></span>':""}
        <button type="button" class="pf-tab-close" data-close-doc="${t}" title="Close document">${d("close",10)}</button>
      </div>`).join(""),j()}function da(){Va.innerHTML=Oa.map(e=>`<button type="button" class="pf-persona${W===e.id?" is-active":""}" data-persona="${e.id}">${e.label}</button>`).join("")}function Ka(){return[{id:"export",label:"Export a PDF",icon:"export",tone:"blue",personas:["all","convert"],action:()=>ct()},{id:"sign",label:"Fill & Sign",icon:"sign",tone:"violet",personas:["all","esign"],action:()=>{A(_e()),I("fields"),Y("textbox"),y("Click a form field to fill it in")}},{id:"edit",label:"Edit a PDF",icon:"edit",tone:"rose",personas:["all","edit"],action:()=>{I("comments"),Y("text"),P("Select text on a page, then choose Highlight or Note",3600)}},{id:"create",label:"Create a PDF",icon:"create",tone:"red",personas:["all","convert"],action:()=>et()},{id:"combine",label:"Combine files",icon:"combine",tone:"blue",personas:["all","convert"],action:()=>kt()},{id:"organize",label:"Organize pages",icon:"organize",tone:"green",personas:["all","edit","convert"],action:()=>tt()},{id:"comments",label:"Add comments",icon:"comment",tone:"amber",personas:["all","edit"],action:()=>{I("comments"),Y("text"),P("Select text to highlight, or drag the note tool",3600)}},{id:"scan",label:"Scan & OCR",icon:"scan",tone:"green",personas:["all","convert"],action:()=>os()},{id:"protect",label:"Protect a PDF",icon:"protect",tone:"blue",personas:["all","convert","esign"],action:()=>Bt()},{id:"redact",label:"Redact a PDF",icon:"redact",tone:"red",personas:["all","edit"],action:()=>is()},{id:"compress",label:"Compress a PDF",icon:"compress",tone:"red",personas:["all","convert"],action:()=>ma()},{id:"form",label:"Prepare a form",icon:"form",tone:"violet",personas:["all","esign"],action:()=>{A(_e()),I("fields"),ue=!0,j(),x(),y("Field highlighting is on")}},{id:"stamp",label:"Add a stamp",icon:"stamp",tone:"violet",personas:["all","edit"],action:()=>rs()},{id:"certificate",label:"Use a certificate",icon:"certificate",tone:"teal",personas:["all","esign"],action:()=>ls()},{id:"more",label:"View more",icon:"more",tone:"blue",personas:["all"],action:()=>{qe=!qe,xe()}},{id:"split",label:"Split document",icon:"insert",tone:"amber",personas:["convert"],action:()=>wt()},{id:"extract",label:"Extract pages",icon:"export",tone:"teal",personas:["convert"],action:()=>ot()},{id:"fonts",label:"Fonts & properties",icon:"info",tone:"violet",personas:["convert","edit"],action:()=>xt()}]}function Zn(){const e=Ka();return W==="all"?qe?e.filter(t=>t.personas.includes("all")):e.filter(t=>t.personas.includes("all")&&t.id!=="more"):e.filter(t=>t.personas.includes(W))}function Jn(){return W==="all"?"All tools":W==="read"?"Read":W==="edit"?"Edit":W==="convert"?"Convert":"E-Sign"}function xe(){const e=Zn(),t=W==="all"&&!qe;Ua.innerHTML=`
    <header class="pf-tools-head">
      <h2>${Jn()}</h2>
      <button type="button" class="pf-icon-btn" data-tools-close title="Hide the tools panel">${d("close",13)}</button>
    </header>
    <div class="pf-tools-list">
      ${e.map(a=>`<button type="button" class="pf-tool-row tone-${a.tone}" data-tool="${a.id}">
            <span class="pf-tool-icon">${d(a.icon,18)}</span>
            <span class="pf-tool-label">${a.label}</span>
          </button>`).join("")}
      ${t?'<button type="button" class="pf-tool-row pf-tool-more" data-tool="more"><span class="pf-tool-icon"></span><span class="pf-tool-label">View more</span></button>':""}
    </div>
    <div class="pf-tools-foot">
      <span>${f().pages.length} pages · ${f().comments.length} comments</span>
      <span class="pf-tools-foot-badge">DEMO</span>
    </div>
  `}function Ya(){Ga.innerHTML=Ha.map(e=>`<button type="button" class="pf-rail-btn${Ae===e.id?" is-active":""}" data-rail-tool="${e.id}" title="${e.label} (${e.shortcut})">${d(e.icon,17)}</button>`).join("")}function ea(){Wa.innerHTML=qa.map(e=>{const t=e.id==="comments"?f().comments.length:0;return`<button type="button" class="pf-side-btn${E&&C===e.id?" is-active":""}" data-side-tab="${e.id}" title="${e.label}">${d(e.icon,17)}${t?`<span class="pf-side-badge">${t}</span>`:""}</button>`}).join("")}function I(e){C=e,E=!0,Fe=null,x(),j()}function Y(e){Ae=e,Ya();const t=Ha.find(a=>a.id===e);t&&P(`${t.label} tool selected`,2e3)}function x(){if(!E){Ne.innerHTML="",ea();return}const e=f(),t={comments:e.comments.length,pages:e.pages.length,bookmarks:e.bookmarks.length,layers:3,fields:e.fields.length,search:O.length},a=qa.find(n=>n.id===C),s=(()=>{switch(C){case"comments":return Qn();case"pages":return to();case"bookmarks":return ao();case"layers":return so();case"fields":return no();case"search":return oo()}})();Ne.innerHTML=`
    <header class="pf-side-head">
      <h2>${(a==null?void 0:a.label)??""}<span class="pf-side-count">${t[C]}</span></h2>
      <div class="pf-side-head-actions">
        ${C==="comments"?'<button type="button" class="pf-text-btn" data-add-comment>Add comment</button>':""}
        <button type="button" class="pf-icon-btn" data-side-close title="Close panel">${d("close",13)}</button>
      </div>
    </header>
    <div class="pf-side-body">${s}</div>
  `,ea()}function Qn(){const e=f();return e.comments.length?e.pages.map((a,s)=>{const n=e.comments.filter(o=>o.pageId===a.id);return{page:a,index:s,items:n}}).filter(a=>a.items.length>0).map(a=>`<section class="pf-comment-group">
        <header class="pf-group-head"><span>Page ${a.index+1}</span><em>${w(Oe(a.page))}</em></header>
        ${a.items.map(s=>Xn(s)).join("")}
      </section>`).join(""):`<div class="pf-empty">${d("comment",28)}<p>No comments yet.</p><span>Select text on a page and choose Highlight or Note.</span></div>`}function Xn(e){const t=ze(e.pageId),a=e.kind==="highlight"?"Highlight":e.kind==="underline"?"Underline":e.kind==="textbox"?"Text box":"Note";return`<article class="pf-comment${e.resolved?" is-resolved":""}" data-comment="${e.id}">
    <div class="pf-comment-head">
      <span class="pf-avatar" style="--avatar:${e.accent}">${w(e.initials)}</span>
      <div class="pf-comment-title">
        <strong>${w(e.author)}</strong>
        <span>${a} · ${Sa(e.date)}${t>=0?` · page ${t+1}`:""}</span>
      </div>
      <button type="button" class="pf-icon-btn pf-comment-menu" data-comment-menu="${e.id}" title="Comment options">${d("dots",14)}</button>
    </div>
    ${e.quote?`<blockquote class="pf-comment-quote">${w(e.quote)}</blockquote>`:""}
    ${e.body?`<p class="pf-comment-body">${w(e.body)}</p>`:""}
    ${e.replies.length?`<div class="pf-replies">${e.replies.map(s=>`<div class="pf-reply">
                <span class="pf-avatar pf-avatar-sm" style="--avatar:${e.accent}">${w(s.initials)}</span>
                <div>
                  <div class="pf-reply-head"><strong>${w(s.author)}</strong><span>${Sa(s.date)}</span></div>
                  <p>${w(s.body)}</p>
                </div>
              </div>`).join("")}</div>`:""}
    ${Fe===e.id?`<div class="pf-reply-form">
            <textarea data-reply-input placeholder="Write a reply…" rows="2"></textarea>
            <div class="pf-reply-actions">
              <button type="button" class="pf-btn pf-btn-ghost" data-reply-cancel>Cancel</button>
              <button type="button" class="pf-btn pf-btn-primary" data-reply-submit="${e.id}">Reply</button>
            </div>
          </div>`:`<div class="pf-comment-actions">
            <button type="button" class="pf-text-btn" data-comment-reply="${e.id}">${d("reply",13)} Reply</button>
            <button type="button" class="pf-text-btn" data-comment-resolve="${e.id}">${e.resolved?"Reopen":"Resolve"}</button>
          </div>`}
  </article>`}function eo(e){return`<span class="pf-mini${e.kind==="cover"?" is-dark":""}"><span class="pf-mini-title">${w(e.kind==="cover"?"◆":e.label||"—")}</span><span class="pf-mini-rule"></span><span class="pf-mini-rule short"></span></span>`}function to(){const e=f();return`<div class="pf-page-list">
    ${e.pages.map((t,a)=>`<div class="pf-page-item${a===u?" is-current":""}" data-page-index="${a}">
          ${eo(t)}
          <div class="pf-page-copy">
            <strong>${a+1} <span>${w(Oe(t))}</span></strong>
            <em>${w(t.title)}</em>
          </div>
          ${t.rotation?`<span class="pf-page-rot" title="Rotated ${t.rotation}°">${d("rotate",13)}</span>`:""}
          <button type="button" class="pf-icon-btn pf-page-more" data-page-menu="${a}" title="Page options">${d("dots",14)}</button>
        </div>`).join("")}
  </div>
  <div class="pf-side-foot">
    <button type="button" class="pf-text-btn" data-open-organizer>${d("organize",14)} Organize pages</button>
    <span class="pf-side-foot-meta">${e.pages.length} pages</span>
  </div>`}function ao(){const e=f(),t=e.bookmarks,a=n=>{let o=t[n].depth;for(let i=n-1;i>=0&&o>0;i-=1)if(t[i].depth<o){if(Ze.has(t[i].id))return!0;o=t[i].depth}return!1};return`<div class="pf-bookmarks">${t.map((n,o)=>{if(a(o))return"";const i=t[o+1],l=i?i.depth>n.depth:!1,p=Ze.has(n.id),r=n.pageId?ze(n.pageId):-1,c=r>=0?Oe(e.pages[r]):"";return`<div class="pf-bm-row${za===n.id?" is-selected":""}${n.depth>0?" is-child":""}" data-bm="${n.id}" style="--depth:${n.depth}">
        <span class="pf-bm-caret" data-bm-toggle="${n.id}">${l?d(p?"chevron-right":"chevron-down",12):""}</span>
        <span class="pf-bm-title">${w(n.title)}</span>
        <span class="pf-bm-page">${w(c)}</span>
      </div>`}).join("")}</div>
  <div class="pf-side-foot"><span class="pf-side-foot-meta">Nested outline · click a row to jump</span></div>`}function so(){return`<div class="pf-layers">
    ${[{key:"draft",label:"Draft watermark",note:"Optional content layer"},{key:"notes",label:"Print-only notes",note:"Hidden on screen by default"},{key:"annotations",label:"Annotations",note:"Highlights, underlines and ink"}].map(t=>`<div class="pf-layer-row">
          <button type="button" class="pf-icon-btn" data-layer-toggle="${t.key}" title="Toggle ${t.label}">${d(Ce[t.key]?"eye":"eye-off",15)}</button>
          <div><strong>${t.label}</strong><em>${t.note}</em></div>
          <span class="pf-layer-state">${Ce[t.key]?"on":"off"}</span>
        </div>`).join("")}
  </div>
  <p class="pf-panel-note">Layers are stored as optional content in the PDF. Toggling one re-renders the
  page without touching its other objects.</p>`}function no(){const e=f();return e.fields.length?`<div class="pf-fields">
    <p class="pf-panel-note">${e.fields.length} fields on page ${_e()+1}. Values are stored per field.</p>
    ${e.fields.map(t=>{const a=e.values[t.id],s=t.type==="checkbox"||t.type==="radio"?a?"yes":"no":String(a??"");return`<button type="button" class="pf-field-row" data-field-jump="${t.id}">
          <span class="pf-field-type">${d(t.type==="checkbox"||t.type==="radio"?"check":"form",14)}</span>
          <span class="pf-field-name">${w(t.name)}</span>
          <span class="pf-field-value">${w(s)||"—"}</span>
        </button>`}).join("")}
  </div>
  <div class="pf-side-foot">
    <button type="button" class="pf-text-btn" data-highlight-fields>${d("highlight",14)} ${ue?"Hide field highlight":"Highlight fields"}</button>
    <button type="button" class="pf-text-btn" data-clear-form>Clear form</button>
  </div>`:`<div class="pf-empty">${d("fields",28)}<p>No form fields.</p><span>This document has no interactive form.</span></div>`}function oo(){return`<div class="pf-search-panel">
    <label class="pf-search-field">${d("search",14)}<input id="pf-side-search" type="text" placeholder="Search this document" value="${w(fe)}" spellcheck="false" /></label>
    <div class="pf-search-meta">${fe?`${O.length} matches`:"Search as you type"}</div>
    <div class="pf-search-results">
      ${O.map((e,t)=>`<button type="button" class="pf-search-result${t===ie?" is-current":""}" data-search-hit="${t}">
            <span class="pf-search-page">Page ${e.pageIndex+1}</span>
            <span class="pf-search-snippet">${w(e.snippet)}</span>
          </button>`).join("")}
    </div>
  </div>`}function te(){const e=f();S.innerHTML=e.pages.map((t,a)=>{const s=Qt.get(t.id)??[];return`<div class="pf-page-wrap${a===u?" is-current":""}" data-page-id="${t.id}" data-page-index="${a}">
        <div class="pf-page-frame" data-rot="${t.rotation}">
          <div class="pf-page-turn" style="--pf-rot:${t.rotation}deg">
            ${oa(t,e)}
            ${s.length?`<svg class="pf-ink" viewBox="0 0 ${He} ${Je}" preserveAspectRatio="none">${s.map(n=>`<path d="${n}" fill="none" stroke="#c2412d" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`).join("")}</svg>`:""}
          </div>
        </div>
      </div>`}).join(""),S.style.setProperty("--pf-zoom",String(re)),io(),ro(),Ee(),ge(),ae(),fe.trim()&&ga(!1)}function io(){const e=f();for(const t of e.comments){if(t.kind!=="highlight"&&t.kind!=="underline"||!t.quote)continue;const a=S.querySelector(`.pf-page-wrap[data-page-id="${t.pageId}"]`);a&&qn(a,t.quote,t.id,t.kind==="highlight"?"pg-annot-highlight":"pg-annot-underline")}}function ro(){const e=f();S.querySelectorAll("[data-field]").forEach(t=>{if(t instanceof HTMLInputElement&&(t.type==="checkbox"||t.type==="radio")){const a=t.dataset.field;if(!a)return;t.checked=e.values[a]===!0}})}function je(){const e=f();if(!e.fields.length||ke){Ye.hidden=!0,Ye.innerHTML="";return}Ye.hidden=!1,Ye.innerHTML=`
    <span class="pf-banner-icon">${d("form",16)}</span>
    <span class="pf-banner-text">This document contains <strong>${e.fields.length} interactive form fields</strong>.</span>
    <span class="pf-banner-spacer"></span>
    <button type="button" class="pf-btn pf-btn-ghost" data-banner-highlight>${ue?"Hide fields":"Highlight fields"}</button>
    <button type="button" class="pf-icon-btn" data-banner-close title="Dismiss">${d("close",13)}</button>
  `}function Ee(){S.querySelectorAll(".pf-page-wrap").forEach(e=>{e.classList.toggle("is-current",Number(e.dataset.pageIndex)===u)})}function ge(){const e=f().pages.length;Ct.innerHTML=`
    <div class="pf-dock-page">
      <input id="pf-page-input" type="text" inputmode="numeric" value="${u+1}" aria-label="Page number" />
      <span>/ ${e}</span>
    </div>
    <div class="pf-dock-nav">
      <button type="button" class="pf-dock-btn" data-dock="prev" title="Previous page">${d("chevron-up",13)}</button>
      <button type="button" class="pf-dock-btn" data-dock="next" title="Next page">${d("chevron-down",13)}</button>
    </div>
    <div class="pf-dock-sep"></div>
    <button type="button" class="pf-dock-btn" data-dock="zoom-out" title="Zoom out">${d("minus",14)}</button>
    <button type="button" class="pf-dock-zoom" data-dock="zoom-menu" title="Zoom presets">${Math.round(re*100)}%</button>
    <button type="button" class="pf-dock-btn" data-dock="zoom-in" title="Zoom in">${d("plus",14)}</button>
    <button type="button" class="pf-dock-btn" data-dock="fit" title="Fit page">${d("fit",14)}</button>
    <button type="button" class="pf-dock-btn" data-dock="rotate" title="Rotate page clockwise">${d("rotate",14)}</button>
    <button type="button" class="pf-dock-btn" data-dock="find" title="Find in document">${d("search",14)}</button>
  `}function ae(){var s;const e=f(),t=e.pages[u],a=((s=Tt.find(n=>n.id===he))==null?void 0:s.label)??he;Yn.innerHTML=`
    <span>${t?`Page ${u+1} of ${e.pages.length} · ${w(Oe(t))}`:"No pages"}</span>
    <span class="pf-status-sep"></span>
    <span>${a}</span>
    <span class="pf-status-sep"></span>
    <span>US Letter · 8.5 × 11 in</span>
    <span class="pf-status-sep"></span>
    <span>${Math.round(re*100)}%</span>
    <span class="pf-status-sep"></span>
    <span class="pf-status-file">${w(e.name)}${e.dirty?" · edited":""}</span>
    <span class="pf-status-app">PdfCraft · LiteGUI</span>
  `}function le(){Lt(),da(),xe(),Ya(),x(),te(),je(),me(),j(),ea(),st()}function Ie(e,t=""){re=Math.min(Un,Math.max(Vn,e)),S.style.setProperty("--pf-zoom",String(re)),ge(),ae(),t&&P(t,1600)}function $e(e){Ie(re+e)}function At(){const e=K.clientWidth-120;Ie(e/He,"Fit width")}function Xe(){const e=K.clientHeight-96;Ie(e/Je,"Fit page")}function It(){Ie(1,"Actual size")}function A(e,t=!0){const a=f().pages.length,s=Math.min(a-1,Math.max(0,e));u=s;const n=S.querySelector(`.pf-page-wrap[data-page-index="${s}"]`);if(n&&he!=="single"){const o=K.getBoundingClientRect(),i=n.getBoundingClientRect(),l=K.scrollTop+(i.top-o.top)-26;K.scrollTo({top:l,behavior:t?"smooth":"auto"})}Ee(),ge(),ae(),C==="pages"&&E&&x()}function lo(){if(H)return;const e=Array.from(S.querySelectorAll(".pf-page-wrap"));if(!e.length)return;const t=K.getBoundingClientRect(),a=t.top+t.height/2;let s=0,n=Number.POSITIVE_INFINITY;e.forEach((o,i)=>{const l=o.getBoundingClientRect(),p=Math.abs(l.top+l.height/2-a);p<n&&(n=p,s=i)}),s!==u&&(u=s,Ee(),ge(),ae(),C==="pages"&&E&&x())}function Le(e){var t;he=e,S.className=`pf-pages mode-${e}`,Ee(),window.requestAnimationFrame(()=>A(u,!1)),ae(),P(`${(t=Tt.find(a=>a.id===e))==null?void 0:t.label} layout`,1600)}function Pt(e){ee=e,j(),H&&me(),y(e==="dark"?"Dark theme":"Light theme")}function ua(e){var a;const t=W==="read";W=e,e==="read"?(t||(ft=he,gt=re,We={open:E,tab:C},Ta=de),de=!1,E=!1,Le("two"),Ie(.72),xe()):(t&&ft&&(Le(ft),gt&&Ie(gt),ft=null,gt=null),t&&We&&(E=We.open,C=We.tab,We=null),de=t?Ta:!0,e==="edit"&&(E=!0,C="comments"),e==="esign"&&(E=!0,C="fields",A(_e())),e==="convert"&&(E=!0,C="pages"),xe()),da(),x(),j(),P(`${(a=Oa.find(s=>s.id===e))==null?void 0:a.label} workspace`,1800)}function _e(){const t=f().pages.findIndex(a=>a.kind==="form");return t>=0?t:0}function co(e){e===_||e<0||e>=L.length||(_=e,u=0,Fe=null,ke=!1,H=!1,le(),K.scrollTop=0,P(`${f().name} opened`,1600))}function ta(e){const t=e==="showcase"?Ca():Fs(),a=Ns(t,{dirty:!1});L.push(a),_=L.length-1,u=0,ke=!1,H=!1,le(),K.scrollTop=0,y(`${a.name} opened`,"success")}function Rt(){const e=Za(),t={id:v("doc"),name:`untitled-${L.length+1}.pdf`,pages:[e],comments:[],bookmarks:[{id:v("bm"),title:"Blank page",pageId:e.id,depth:0}],fields:[],values:{},meta:{title:"untitled",author:"",subject:"",keywords:""},dirty:!0};L.push(t),_=L.length-1,u=0,le(),y("Blank document created","success")}function Za(){return{id:v("page"),kind:"blank",label:"",title:"Blank page",section:"Untitled",rotation:0,blank:!0}}function Dt(e){if(L.length===1){y("Keep at least one document open","warning");return}const t=L[e],a=()=>{L.splice(e,1),_>=L.length&&(_=L.length-1),u=Math.min(u,f().pages.length-1),le(),y(`${t.name} closed`)};if(!t.dirty){a();return}D({title:`Save changes to “${t.name}”?`,subtitle:"Your edits will be lost if you close without saving.",body:'<p class="pf-dialog-text">This document has unsaved page and comment changes.</p>',footer:`<button type="button" class="pf-btn pf-btn-ghost" data-close-cancel>Cancel</button>
      <button type="button" class="pf-btn pf-btn-ghost" data-close-discard>Don’t save</button>
      <button type="button" class="pf-btn pf-btn-primary" data-close-save>Save</button>`,onMount:(s,n)=>{var o,i,l;(o=s.querySelector("[data-close-cancel]"))==null||o.addEventListener("click",n),(i=s.querySelector("[data-close-discard]"))==null||i.addEventListener("click",()=>{n(),a()}),(l=s.querySelector("[data-close-save]"))==null||l.addEventListener("click",()=>{lt(),n(),a()})}})}function lt(){const e=f();try{window.localStorage.setItem(`pdfcraft:${e.id}`,JSON.stringify({...e,dirty:!1}))}catch{}e.dirty=!1,Lt(),ae(),y(`Saved ${e.name} locally`,"success")}function ha(){ct()}function fa(e,t,a){const s=new Map,n=t.map(r=>{const c={...r,id:v("page")};return s.set(r.id,c.id),c}),o=e.comments.filter(r=>s.has(r.pageId)).map(r=>({...r,id:v("comment"),pageId:s.get(r.pageId),replies:r.replies.map(c=>({...c,id:v("reply")}))})),i=e.bookmarks.filter(r=>!r.pageId||s.has(r.pageId)).map(r=>({...r,id:v("bm"),pageId:r.pageId?s.get(r.pageId):void 0})),l=e.fields.filter(r=>s.has(r.pageId)).map(r=>({...r,pageId:s.get(r.pageId)})),p={};for(const r of l)r.id in e.values&&(p[r.id]=e.values[r.id]);return{id:v("doc"),name:a,pages:n,comments:o,bookmarks:i,fields:l,values:p,meta:{...e.meta,title:a.replace(/\.pdf$/i,"")},dirty:!0}}function Ja(e,t){L.push(e),_=L.length-1,u=0,ke=!1,H=!1,le(),y(t,"success")}function Me(e){if(H){const a=Se();if(!a.length){y("Select one or more pages first");return}Q(e===1?"Rotate pages clockwise":"Rotate pages counter-clockwise"),a.forEach(s=>Ma(s,e)),q(),me(),te(),P(`${a.length} page${a.length===1?"":"s"} rotated`,1600);return}const t=f().pages[u];t&&(Q(e===1?"Rotate page clockwise":"Rotate page counter-clockwise"),Ma(t,e),q(),te(),P(`Page ${u+1} rotated to ${t.rotation}°`,1600))}function Ft(){const e=f(),t=H?Se():[e.pages[u]].filter(Boolean);if(!t.length)return;if(t.length>=e.pages.length){y("At least one page must remain","warning");return}Q("Delete pages");const a=new Set(t.map(s=>s.id));e.pages=e.pages.filter(s=>!a.has(s.id)),e.comments=e.comments.filter(s=>!a.has(s.pageId)),e.bookmarks=e.bookmarks.filter(s=>!s.pageId||!a.has(s.pageId)),e.fields=e.fields.filter(s=>!a.has(s.pageId)),B.clear(),u=Math.min(u,e.pages.length-1),q(),le(),P(`${a.size} page${a.size===1?"":"s"} deleted`,1600)}function et(){const e=f(),t=H&&B.size?Math.max(...Se().map(s=>e.pages.indexOf(s)))+1:u+1;Q("Insert blank page");const a=Za();e.pages.splice(t,0,a),u=t,q(),H&&(B=new Set([a.id]),me()),te(),x(),P("Blank page inserted",1600)}function Nt(){const e=f(),t=H?Se():[e.pages[u]].filter(Boolean);if(!t.length)return;Q("Duplicate pages");const a=[];for(const s of t){const n=e.pages.indexOf(s),o={...s,id:v("page")};e.pages.splice(n+1+a.length,0,o),a.push(o)}B=new Set(a.map(s=>s.id)),u=e.pages.indexOf(a[0]),q(),me(),te(),x(),P(`${a.length} page${a.length===1?"":"s"} duplicated`,1600)}function yt(e){const t=f(),a=H?Se():[t.pages[u]].filter(Boolean);if(!a.length)return;const s=a.map(o=>t.pages.indexOf(o)).sort((o,i)=>e===1?i-o:o-i);Q(e===1?"Move pages later":"Move pages earlier");let n=0;for(const o of s){const i=o+e;if(i<0||i>=t.pages.length)continue;const l=t.pages[o];t.pages[o]=t.pages[i],t.pages[i]=l,n+=1}if(!n){J.pop(),y(e===1?"Already at the end":"Already at the start");return}u=t.pages.indexOf(a[0]),q(),me(),te(),x(),P("Page order updated",1600)}function Se(){return f().pages.filter(t=>B.has(t.id))}function tt(){var e;H=!0,B.size||(B=new Set([(e=f().pages[u])==null?void 0:e.id].filter(Boolean))),j(),me(),P("Organize pages · click to select, ⌘-click to add, drag to reorder",3e3)}function Qa(){H=!1,j(),Xt.classList.remove("is-organizing"),X.hidden=!0,A(u,!1),x(),P("Organize pages closed",1600)}function me(){if(!H){X.hidden=!0,X.innerHTML="",Xt.classList.remove("is-organizing");return}X.hidden=!1,Xt.classList.add("is-organizing");const e=f(),t=Se();X.innerHTML=`
    <div class="pf-org-toolbar">
      <div class="pf-org-status">
        ${d("organize",15)}
        <strong>${t.length?`${t.length} page${t.length===1?"":"s"} selected`:"Organize pages"}</strong>
        <span>Rotate, delete, insert or reorder, then close.</span>
      </div>
      <div class="pf-org-actions">
        <button type="button" class="pf-rail-btn" data-org="rotate-ccw" title="Rotate counter-clockwise">${d("rotate-ccw",16)}</button>
        <button type="button" class="pf-rail-btn" data-org="rotate-cw" title="Rotate clockwise">${d("rotate",16)}</button>
        <button type="button" class="pf-rail-btn" data-org="delete" title="Delete pages">${d("trash",16)}</button>
        <button type="button" class="pf-rail-btn" data-org="insert" title="Insert blank page">${d("insert",16)}</button>
        <button type="button" class="pf-rail-btn" data-org="duplicate" title="Duplicate pages">${d("duplicate",16)}</button>
        <span class="pf-org-sep"></span>
        <button type="button" class="pf-rail-btn" data-org="move-left" title="Move earlier">${d("move-left",16)}</button>
        <button type="button" class="pf-rail-btn" data-org="move-right" title="Move later">${d("move-right",16)}</button>
        <span class="pf-org-sep"></span>
        <button type="button" class="pf-rail-btn" data-org="extract" title="Extract selected pages">${d("export",16)}</button>
        <button type="button" class="pf-btn pf-btn-primary" data-org="done">Done</button>
        <button type="button" class="pf-icon-btn" data-org="close" title="Close organizer">${d("close",15)}</button>
      </div>
    </div>
    <div class="pf-org-grid" id="pf-org-grid">
      ${e.pages.map((a,s)=>`<div class="pf-org-card${B.has(a.id)?" is-selected":""}" data-org-page="${a.id}" draggable="true">
            <div class="pf-org-thumb">
              <div class="pf-thumb-frame" data-rot="${a.rotation}">
                <div class="pf-page-turn" style="--pf-rot:${a.rotation}deg">${oa(a,e)}</div>
              </div>
              <span class="pf-org-index">${s+1}</span>
              ${a.rotation?`<span class="pf-org-rot">${a.rotation}°</span>`:""}
            </div>
            <span class="pf-org-label">${w(Oe(a)===a.title?a.title:`${Oe(a)} · ${a.title}`)}</span>
          </div>`).join("")}
    </div>
  `}const Xa=Bn(()=>ga(!0),140);function Ot(){vt=!0,rt.hidden=!1,Be.focus(),Be.select(),fe&&ga(!0)}function es(){vt=!1,rt.hidden=!0,fe="",Ra(S),O=[],ie=-1,st(),C==="search"&&x()}function ga(e){Ra(S),O=[],ie=-1;const t=fe.trim();if(!t){st(),C==="search"&&x();return}if(f().pages.forEach((s,n)=>{const o=S.querySelector(`.pf-page-wrap[data-page-id="${s.id}"]`);o&&Nn(o,s.id,n,t,O)}),O.length&&(ie=0,O[0].mark.classList.add("is-current"),e)){const s=O[0].pageIndex;s!==u&&(u=s,Ee(),ge(),ae()),St(O[0].mark)}st(),C==="search"&&E&&x()}function at(e){if(!O.length)return;ie=(ie+e+O.length)%O.length;const t=O[ie];Da(S),t.mark.classList.add("is-current"),u=t.pageIndex,Ee(),ge(),ae(),St(t.mark),st(),C==="search"&&E&&x()}function st(){Kn.textContent=`${O.length?ie+1:0} / ${O.length}`,!rt.hidden&&document.activeElement}function po(e){return e==="highlight"?"Highlight":e==="underline"?"Underline":e==="textbox"?"Text box":"Note"}function Ht(e,t={}){const a=f();Q(`Add ${po(e).toLowerCase()}`);const s={id:v("comment"),pageId:t.pageId??a.pages[u].id,kind:e,author:"You",initials:"YO",date:Fa(),body:t.body??"",quote:t.quote,accent:"#b4552f",replies:[]};return a.comments.push(s),q(),te(),x(),je(),xe(),s}function qt(e){D({title:"Add comment",subtitle:"Comments are threaded and saved with the document.",width:480,body:`
      ${e.quote?`<blockquote class="pf-dialog-quote">${w(e.quote)}</blockquote>`:""}
      <label class="pf-field">
        <span>Comment</span>
        <textarea id="pf-comment-text" rows="3" placeholder="What should change?"></textarea>
      </label>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-comment-save>Add comment</button>`,onMount:(t,a)=>{var n;const s=t.querySelector("#pf-comment-text");s==null||s.focus(),(n=t.querySelector("[data-comment-save]"))==null||n.addEventListener("click",()=>{const o=(s==null?void 0:s.value.trim())??"";Ht(e.quote?"highlight":"note",{quote:e.quote,body:o||"Reviewed.",pageId:e.pageId}),a(),I("comments"),y("Comment added","success")})}})}function nt(e){const a=f().comments.find(n=>n.id===e);if(!a)return;const s=ze(a.pageId);s<0||(A(s),window.setTimeout(()=>{const n=S.querySelector(`[data-comment-id="${e}"]`);n&&(St(n),n.classList.add("pf-annot-flash"),window.setTimeout(()=>n.classList.remove("pf-annot-flash"),1800))},380))}function ts(e){const t=f();Q("Delete comment"),t.comments=t.comments.filter(a=>a.id!==e),q(),te(),x(),je(),xe(),y("Comment deleted")}function uo(){const e=f(),t=[{id:"organize",label:"Organize pages",category:"Pages",keywords:"grid thumbnails reorder",run:tt},{id:"rotate-cw",label:"Rotate pages clockwise",category:"Pages",shortcut:"⌘R",run:()=>Me(1)},{id:"rotate-ccw",label:"Rotate pages counter-clockwise",category:"Pages",shortcut:"⇧⌘R",run:()=>Me(-1)},{id:"delete-pages",label:"Delete pages",category:"Pages",run:Ft},{id:"insert-blank",label:"Insert blank page",category:"Pages",run:et},{id:"duplicate",label:"Duplicate pages",category:"Pages",run:Nt},{id:"extract",label:"Extract pages…",category:"Pages",run:()=>ot()},{id:"split",label:"Split document…",category:"Pages",run:()=>wt()},{id:"combine",label:"Combine files…",category:"Pages",run:()=>kt()},{id:"continuous",label:"Continuous layout",category:"View",run:()=>Le("continuous")},{id:"single",label:"Single page layout",category:"View",run:()=>Le("single")},{id:"two-up",label:"Two-up layout",category:"View",run:()=>Le("two")},{id:"read-mode",label:"Read mode",category:"View",run:()=>ua("read")},{id:"zoom-in",label:"Zoom in",category:"View",shortcut:"⌘+",run:()=>$e(.1)},{id:"zoom-out",label:"Zoom out",category:"View",shortcut:"⌘−",run:()=>$e(-.1)},{id:"fit-width",label:"Fit width",category:"View",shortcut:"⌘1",run:At},{id:"fit-page",label:"Fit page",category:"View",shortcut:"⌘9",run:Xe},{id:"actual-size",label:"Actual size",category:"View",shortcut:"⌘0",run:It},{id:"theme",label:ee==="dark"?"Switch to light theme":"Switch to dark theme",category:"View",run:()=>Pt(ee==="dark"?"light":"dark")},{id:"find",label:"Find in document",category:"Edit",shortcut:"⌘F",run:Ot},{id:"undo",label:`Undo${J.length?` ${J[J.length-1].label}`:""}`,category:"Edit",shortcut:"⌘Z",run:la},{id:"redo",label:`Redo${oe.length?` ${oe[oe.length-1].label}`:""}`,category:"Edit",shortcut:"⇧⌘Z",run:ca},{id:"save",label:"Save",category:"File",shortcut:"⌘S",run:lt},{id:"save-copy",label:"Save a copy…",category:"File",shortcut:"⇧⌘S",run:ha},{id:"export",label:"Export a PDF…",category:"File",shortcut:"⇧⌘E",run:()=>ct()},{id:"open",label:"Open document…",category:"File",shortcut:"⌘O",run:zt},{id:"new-blank",label:"New blank document",category:"File",run:Rt},{id:"close-doc",label:"Close document",category:"File",shortcut:"⌘W",run:()=>Dt(_)},{id:"properties",label:"Document properties…",category:"Document",run:xt},{id:"protect",label:"Protect document…",category:"Document",run:Bt},{id:"compress",label:"Compress a PDF…",category:"Convert",run:ma},{id:"redact",label:"Redact a PDF…",category:"Edit",run:is},{id:"scan",label:"Scan & OCR…",category:"Convert",run:os},{id:"stamp",label:"Add a stamp…",category:"Edit",run:rs},{id:"certificate",label:"Use a certificate…",category:"Document",run:ls},{id:"fill-sign",label:"Fill & Sign",category:"Document",run:()=>{A(_e()),I("fields"),Y("textbox")}},{id:"prepare-form",label:"Prepare a form",category:"Document",run:()=>{A(_e()),I("fields"),ue=!0,j(),x()}},{id:"comments",label:"Comments panel",category:"Panels",run:()=>I("comments")},{id:"pages-panel",label:"Pages panel",category:"Panels",run:()=>I("pages")},{id:"bookmarks-panel",label:"Bookmarks panel",category:"Panels",run:()=>I("bookmarks")},{id:"layers-panel",label:"Layers panel",category:"Panels",run:()=>I("layers")},{id:"fields-panel",label:"Fields panel",category:"Panels",run:()=>I("fields")},{id:"highlight-fields",label:ue?"Hide form field highlight":"Highlight form fields",category:"Document",run:ba},{id:"clear-form",label:"Clear form",category:"Document",run:fs},{id:"print",label:"Print…",category:"File",shortcut:"⌘P",run:_t},{id:"preferences",label:"Preferences…",category:"View",run:cs},{id:"shortcuts",label:"Keyboard shortcuts",category:"Help",shortcut:"?",run:jt},{id:"about",label:"About PdfCraft",category:"Help",run:ds}];return e.pages.length&&(t.push({id:"first-page",label:"Go to first page",category:"Pages",run:()=>A(0)}),t.push({id:"last-page",label:"Go to last page",category:"Pages",run:()=>A(e.pages.length-1)})),t}function as(){if(document.querySelector(".pf-palette-layer"))return;it();const e=document.createElement("div");e.className="pf-palette-layer",e.innerHTML=`
    <div class="pf-palette" role="dialog" aria-label="Command palette">
      <div class="pf-palette-input">
        ${d("search",17)}
        <input id="pf-palette-input" type="text" placeholder="Search every tool and command" spellcheck="false" autocomplete="off" />
        <kbd>esc</kbd>
      </div>
      <div class="pf-palette-results" id="pf-palette-results"></div>
      <div class="pf-palette-foot"><span>↑↓ to navigate</span><span>↵ to run</span><span>⌘K anywhere</span></div>
    </div>
  `,document.body.appendChild(e);const t=e.querySelector("#pf-palette-input"),a=e.querySelector("#pf-palette-results");if(!t||!a)return;const s=uo();let n=s,o=0;const i=()=>{a.innerHTML=n.length?n.map((c,g)=>`<button type="button" class="pf-palette-item${g===o?" is-active":""}" data-index="${g}">
              <span class="pf-palette-label">${w(c.label)}</span>
              <span class="pf-palette-cat">${w(c.category)}</span>
              ${c.shortcut?`<kbd>${w(c.shortcut)}</kbd>`:""}
            </button>`).join(""):'<div class="pf-palette-empty">No matching command</div>'},l=c=>{c&&(p(),c.run())},p=()=>{document.removeEventListener("keydown",r,!0),e.remove()},r=c=>{c.key==="Escape"?(c.preventDefault(),p()):c.key==="ArrowDown"?(c.preventDefault(),o=Math.min(n.length-1,o+1),i()):c.key==="ArrowUp"?(c.preventDefault(),o=Math.max(0,o-1),i()):c.key==="Enter"&&(c.preventDefault(),l(n[o]))};document.addEventListener("keydown",r,!0),e.addEventListener("mousedown",c=>{c.target===e&&p()}),t.addEventListener("input",()=>{const c=t.value.trim().toLowerCase();n=s.filter(g=>`${g.label} ${g.category} ${g.keywords??""}`.toLowerCase().includes(c)),o=0,i()}),a.addEventListener("click",c=>{const g=c.target.closest("[data-index]");g&&l(n[Number(g.dataset.index)])}),i(),t.focus()}function ho(){const e=J.length?`Undo ${J[J.length-1].label}`:"Undo",t=oe.length?`Redo ${oe[oe.length-1].label}`:"Redo";return[{id:"file",label:"File",icon:"file",items:()=>[{label:"Open…",shortcut:"⌘O",action:zt},{label:"Open recent",icon:"rotate-ccw",action:()=>ss()},{separator:!0},{label:"New blank document",action:Rt},{label:"Save",shortcut:"⌘S",action:lt},{label:"Save a copy…",shortcut:"⇧⌘S",action:ha},{label:"Export a PDF…",shortcut:"⇧⌘E",action:()=>ct()},{separator:!0},{label:"Print…",shortcut:"⌘P",action:_t},{label:"Document properties…",action:xt},{separator:!0},{label:"Close document",shortcut:"⌘W",action:()=>Dt(_)}]},{id:"edit",label:"Edit",icon:"edit",items:()=>[{label:e,shortcut:"⌘Z",disabled:!J.length,action:la},{label:t,shortcut:"⇧⌘Z",disabled:!oe.length,action:ca},{separator:!0},{label:"Find in document",shortcut:"⌘F",action:Ot},{label:"Find next",shortcut:"⌘G",action:()=>at(1)},{label:"Find previous",shortcut:"⇧⌘G",action:()=>at(-1)},{separator:!0},{label:"Add comment…",action:()=>qt({pageId:f().pages[u].id})},{label:"Select all text",action:bo}]},{id:"view",label:"View",icon:"eye",items:()=>[...Tt.map(a=>({label:a.label,checked:he===a.id,action:()=>Le(a.id)})),{separator:!0},{label:"Read mode",checked:W==="read",action:()=>ua(W==="read"?"all":"read")},{label:"Zoom in",shortcut:"⌘+",action:()=>$e(.1)},{label:"Zoom out",shortcut:"⌘−",action:()=>$e(-.1)},{label:"Actual size",shortcut:"⌘0",action:It},{label:"Fit width",shortcut:"⌘1",action:At},{label:"Fit page",shortcut:"⌘9",action:Xe},{separator:!0},{label:"Tools panel",checked:de,action:us},{label:"Side panel",checked:E,shortcut:"F4",action:hs},{label:ee==="dark"?"Use light theme":"Use dark theme",icon:ee==="dark"?"sun":"moon",action:()=>Pt(ee==="dark"?"light":"dark")}]},{id:"document",label:"Document",icon:"pages",items:()=>[{label:"Organize pages",icon:"organize",action:tt},{label:"Insert blank page",icon:"insert",action:et},{label:"Duplicate page",icon:"duplicate",action:Nt},{label:"Rotate clockwise",icon:"rotate",action:()=>Me(1)},{label:"Rotate counter-clockwise",icon:"rotate-ccw",action:()=>Me(-1)},{label:"Delete page",icon:"trash",action:Ft},{separator:!0},{label:"Extract pages…",action:()=>ot()},{label:"Split document…",action:()=>wt()},{label:"Combine files…",action:()=>kt()},{separator:!0},{label:"Add comments",checked:C==="comments"&&E,action:()=>I("comments")},{label:"Form fields",checked:C==="fields"&&E,action:()=>I("fields")},{label:"Bookmarks",checked:C==="bookmarks"&&E,action:()=>I("bookmarks")},{label:"Layers",checked:C==="layers"&&E,action:()=>I("layers")},{separator:!0},{label:"Document properties…",icon:"info",action:xt},{label:"Protect document…",icon:"protect",action:Bt},{label:"Compress…",icon:"compress",action:ma}]},{id:"pages",label:"Pages",icon:"pages",items:()=>[{label:"Organize pages",checked:H,action:tt},{label:"Go to first page",action:()=>A(0)},{label:"Go to last page",action:()=>A(f().pages.length-1)},{separator:!0},{label:"Extract pages…",action:()=>ot()},{label:"Split document…",action:()=>wt()},{label:"Combine files…",action:()=>kt()},{separator:!0},{label:"Insert blank page",action:et},{label:"Move earlier",action:()=>yt(-1)},{label:"Move later",action:()=>yt(1)}]},{id:"help",label:"Help",icon:"help",items:()=>[{label:"Keyboard shortcuts",shortcut:"?",action:jt},{label:"Navigation guide",icon:"info",action:ps},{label:"Preferences…",icon:"settings",action:cs},{separator:!0},{label:"About PdfCraft",icon:"logo",action:ds}]}]}function fo(e){const t=e.getBoundingClientRect(),a=ho();Qe(t.left,t.bottom+4,a.map(s=>({label:s.label,icon:s.icon,action:()=>go(s,t.left,t.bottom+4)})),e)}function go(e,t,a){Qe(t+8,a+4,e.items())}function ss(){const e=document.querySelector("#pf-recents");e&&_n(e,[{label:"pdfcraft-showcase.pdf",icon:"file",action:()=>ta("showcase")},{label:"field-notes.pdf",icon:"file",action:()=>ta("notes")},{separator:!0},{label:"New blank document",icon:"create",action:Rt}])}function zt(){D({title:"Open a document",subtitle:"This demo ships two generated documents; a production build reads local PDF files.",width:560,body:`
      <div class="pf-open-list">
        <button type="button" class="pf-open-row" data-open-doc="showcase">
          <span class="pf-open-icon">${d("file",18)}</span>
          <span><strong>pdfcraft-showcase.pdf</strong><em>13 pages · typography specimen · 14 comments</em></span>
          <span class="pf-open-badge">Bundled</span>
        </button>
        <button type="button" class="pf-open-row" data-open-doc="notes">
          <span class="pf-open-icon">${d("file",18)}</span>
          <span><strong>field-notes.pdf</strong><em>4 pages · checklist, invoice and sign-off</em></span>
          <span class="pf-open-badge">Bundled</span>
        </button>
        <button type="button" class="pf-open-row is-disabled" disabled>
          <span class="pf-open-icon">${d("folder",18)}</span>
          <span><strong>Import a PDF…</strong><em>Not part of the LiteGUI demo build</em></span>
        </button>
      </div>
      <p class="pf-dialog-text">Opening a bundled document adds a tab. Edits stay in the tab until you
      close it; “Save” writes the document to browser storage.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-new-doc>New blank document</button>`,onMount:(e,t)=>{var a;e.querySelectorAll("[data-open-doc]").forEach(s=>{s.addEventListener("click",()=>{t(),ta(s.dataset.openDoc==="notes"?"notes":"showcase")})}),(a=e.querySelector("[data-new-doc]"))==null||a.addEventListener("click",()=>{t(),Rt()})}})}function ct(){const e=f(),t=ns(e);D({title:"Export a PDF",subtitle:`${e.name} · ${e.pages.length} pages`,width:560,body:`
      <div class="pf-export-preview">
        <span class="pf-export-icon">${d("export",22)}</span>
        <div><strong>${w(e.name)}</strong><em>US Letter · ${e.pages.length} pages · ${t}</em></div>
      </div>
      <label class="pf-field"><span>Pages</span><input id="pf-export-range" type="text" value="1-${e.pages.length}" /></label>
      <label class="pf-field"><span>Content</span>
        <select id="pf-export-content">
          <option value="text">Text-only reader’s copy</option>
          <option value="text-art">Text and page decoration</option>
        </select>
      </label>
      <p class="pf-dialog-text">The export writes a real, valid PDF: arranged page order, rotation,
      metadata and page numbers are preserved. Rich magazine artwork is reduced to its text on this build.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-export>Export</button>`,onMount:(a,s)=>{var n;(n=a.querySelector("[data-export]"))==null||n.addEventListener("click",()=>{var c;const o=((c=a.querySelector("#pf-export-range"))==null?void 0:c.value)??"",i=aa(o,e.pages.length);if(!i.length){y("That page range selects nothing","warning");return}const l=i.map(g=>mo(e,g)),p=rn(l,e.meta),r=e.name.replace(/\.pdf$/i,"")+"-export.pdf";cn(r,p),s(),y(`Exported ${l.length} page${l.length===1?"":"s"} as ${r}`,"success")})}})}function mo(e,t){const a=e.pages[t],s=document.createElement("div");s.innerHTML=oa(a,e);const n=a.kind==="cover",i=Array.from(s.querySelectorAll(".pg-body p, .pg-body li, .pg-body h2, .pg-body td, .pg-body figcaption, .pg-body .pg-eq-body, .pg-body .pg-caption, .pg-body .pg-script-sample")).map(l=>(l.textContent??"").replace(/\s+/g," ").trim()).filter(l=>l.length>1);return{widthPt:612,heightPt:792,rotation:a.rotation,title:n?"PdfCraft Showcase":a.title,subtitle:n?"A tour of the page, glyph by glyph.":a.section,lines:n?[]:i,dark:n}}function ns(e){return`${((e.pages.length*2200+e.comments.length*180)/1024).toFixed(1)} KB approx.`}function aa(e,t){const a=new Set;for(const s of e.split(",")){const n=s.trim();if(!n)continue;const o=/^(\d+)\s*-\s*(\d+)$/.exec(n);if(o){const l=Math.max(1,Number(o[1])),p=Math.min(t,Number(o[2]));for(let r=l;r<=p;r+=1)a.add(r-1);continue}const i=Number(n);Number.isFinite(i)&&i>=1&&i<=t&&a.add(i-1)}return Array.from(a).sort((s,n)=>s-n)}function ot(e=[]){const t=f(),a=e.length?e.map(s=>t.pages.indexOf(s)+1).join(","):B.size?Se().map(s=>t.pages.indexOf(s)+1).join(","):`${u+1}`;D({title:"Extract pages",subtitle:"Copies pages into a new document; the original stays untouched.",width:520,body:`
      <label class="pf-field"><span>Pages</span><input id="pf-extract-range" type="text" value="${w(a)}" /></label>
      <p class="pf-hint-text" id="pf-extract-preview"></p>
      <label class="pf-field"><span>Name</span><input id="pf-extract-name" type="text" value="${w(t.name.replace(/\.pdf$/i,""))}-extract.pdf" /></label>
      <p class="pf-dialog-text">Links, comments and form values are remapped to the copied pages.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-extract>Extract</button>`,onMount:(s,n)=>{var p;const o=s.querySelector("#pf-extract-range"),i=s.querySelector("#pf-extract-preview"),l=()=>{const r=aa((o==null?void 0:o.value)??"",t.pages.length).length;i&&(i.textContent=`${r} page${r===1?"":"s"} selected`)};o==null||o.addEventListener("input",l),l(),(p=s.querySelector("[data-extract]"))==null||p.addEventListener("click",()=>{var k;const r=aa((o==null?void 0:o.value)??"",t.pages.length);if(!r.length){y("Select at least one page","warning");return}const c=((k=s.querySelector("#pf-extract-name"))==null?void 0:k.value.trim())||"extract.pdf",g=r.map(m=>t.pages[m]),b=fa(t,g,c.endsWith(".pdf")?c:`${c}.pdf`);n(),Ja(b,`${g.length} pages extracted`)})}})}function wt(){const e=f();D({title:"Split document",subtitle:`${e.name} · ${e.pages.length} pages`,width:540,body:`
      <label class="pf-field"><span>Split every</span><input id="pf-split-every" type="number" min="1" max="${e.pages.length}" value="4" /></label>
      <p class="pf-hint-text" id="pf-split-preview"></p>
      <p class="pf-dialog-text">Each part becomes its own document tab, in page order. “Split every page”
      makes a file per page — the reference app’s one-page-per-file case.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-split>Split</button>`,onMount:(t,a)=>{var i;const s=t.querySelector("#pf-split-every"),n=t.querySelector("#pf-split-preview"),o=()=>{const l=Math.max(1,Math.min(e.pages.length,Number(s==null?void 0:s.value)||1)),p=Math.ceil(e.pages.length/l);n&&(n.textContent=`Creates ${p} file${p===1?"":"s"} from ${e.pages.length} pages`)};s==null||s.addEventListener("input",o),o(),(i=t.querySelector("[data-split]"))==null||i.addEventListener("click",()=>{const l=Math.max(1,Math.min(e.pages.length,Number(s==null?void 0:s.value)||1)),p=[];for(let r=0;r<e.pages.length;r+=l){const c=e.pages.slice(r,r+l),g=`${e.name.replace(/\.pdf$/i,"")}-part-${p.length+1}.pdf`;p.push(fa(e,c,g))}a(),p.forEach(r=>L.push(r)),_=L.length-1,u=0,le(),y(`${p.length} part${p.length===1?"":"s"} created`,"success")})}})}function kt(){D({title:"Combine files",subtitle:"Merge open documents into one, keeping each file’s bookmarks and comments.",width:560,body:`<div class="pf-combine-list">
      ${L.map((e,t)=>`<label class="pf-combine-row">
            <input type="checkbox" data-combine="${t}" checked />
            <span>${d("file",16)} <strong>${w(e.name)}</strong></span>
            <em>${e.pages.length} pages</em>
          </label>`).join("")}
    </div>
    <p class="pf-dialog-text">The combined document is a new tab; nothing is removed from the originals.</p>`,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-combine-go>Combine</button>`,onMount:(e,t)=>{var a;(a=e.querySelector("[data-combine-go]"))==null||a.addEventListener("click",()=>{var c;const s=Array.from(e.querySelectorAll("[data-combine]:checked")).map(g=>Number(g.dataset.combine));if(s.length<1){y("Choose at least one file","warning");return}const n=[],o=[],i=[],l=[],p={};for(const g of s){const b=L[g],k=fa(b,b.pages,b.name);n.push(...k.pages),o.push(...k.comments),l.push(...k.fields),Object.assign(p,k.values);const m=(c=k.pages[0])==null?void 0:c.id;i.push({id:v("bm"),title:b.name.replace(/\.pdf$/i,""),pageId:m,depth:0}),i.push(...k.bookmarks.map(h=>({...h,depth:h.depth+1})))}const r={id:v("doc"),name:"combined.pdf",pages:n,comments:o,bookmarks:i,fields:l,values:p,meta:{title:"combined",author:"PdfCraft Studio",subject:"Combined files",keywords:"combined"},dirty:!0};t(),Ja(r,`${s.length} files combined`)})}})}function xt(){const e=f(),t=[["Display","Spectral / serif","system"],["Text","EB Garamond / serif","system"],["Mono","JetBrains Mono","embedded"],["Math","STIX Two Math","system"]];D({title:"Document properties",subtitle:e.name,width:600,body:`
      <div class="pf-tabs-strip" role="tablist">
        <button type="button" class="pf-tab-strip-btn is-active" data-prop-tab="description">Description</button>
        <button type="button" class="pf-tab-strip-btn" data-prop-tab="fonts">Fonts</button>
        <button type="button" class="pf-tab-strip-btn" data-prop-tab="security">Security</button>
      </div>
      <div class="pf-prop-pane" data-pane="description">
        <label class="pf-field"><span>Title</span><input id="pf-meta-title" type="text" value="${w(e.meta.title)}" /></label>
        <label class="pf-field"><span>Author</span><input id="pf-meta-author" type="text" value="${w(e.meta.author)}" /></label>
        <label class="pf-field"><span>Subject</span><input id="pf-meta-subject" type="text" value="${w(e.meta.subject)}" /></label>
        <label class="pf-field"><span>Keywords</span><input id="pf-meta-keywords" type="text" value="${w(e.meta.keywords)}" /></label>
      </div>
      <div class="pf-prop-pane" data-pane="fonts" hidden>
        <table class="pf-props-table"><thead><tr><th>Role</th><th>Font</th><th>Status</th></tr></thead><tbody>
        ${t.map(a=>`<tr><td>${a[0]}</td><td>${a[1]}</td><td>${a[2]}</td></tr>`).join("")}
        </tbody></table>
        <p class="pf-dialog-text">PDF version 1.7 · 13 pages · tagged PDF · US Letter 612 × 792 pt.</p>
      </div>
      <div class="pf-prop-pane" data-pane="security" hidden>
        <div class="pf-security-row"><span>Encryption</span><strong>Not encrypted</strong></div>
        <div class="pf-security-row"><span>Owner password</span><strong>None</strong></div>
        <div class="pf-security-row"><span>Permissions</span><strong>Printing, copying, comments</strong></div>
        <p class="pf-dialog-text">Protect the document to set a user password and restrict editing.</p>
      </div>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-ghost" data-prop-protect>Protect…</button>
      <button type="button" class="pf-btn pf-btn-primary" data-prop-save>Save</button>`,onMount:(a,s)=>{var n,o;a.querySelectorAll("[data-prop-tab]").forEach(i=>{i.addEventListener("click",()=>{a.querySelectorAll(".pf-tab-strip-btn").forEach(l=>l.classList.remove("is-active")),i.classList.add("is-active"),a.querySelectorAll("[data-pane]").forEach(l=>{l.hidden=l.dataset.pane!==i.dataset.propTab})})}),(n=a.querySelector("[data-prop-protect]"))==null||n.addEventListener("click",()=>{s(),Bt()}),(o=a.querySelector("[data-prop-save]"))==null||o.addEventListener("click",()=>{var i,l,p,r;Q("Edit document properties"),e.meta.title=((i=a.querySelector("#pf-meta-title"))==null?void 0:i.value)??e.meta.title,e.meta.author=((l=a.querySelector("#pf-meta-author"))==null?void 0:l.value)??e.meta.author,e.meta.subject=((p=a.querySelector("#pf-meta-subject"))==null?void 0:p.value)??e.meta.subject,e.meta.keywords=((r=a.querySelector("#pf-meta-keywords"))==null?void 0:r.value)??e.meta.keywords,q(),s(),y("Document properties saved","success")})}})}function Bt(){D({title:"Protect with a password",subtitle:"The demo records the choice; the exported file stays unencrypted.",width:520,body:`
      <label class="pf-field"><span>User password</span><input id="pf-password" type="password" placeholder="Required to open" /></label>
      <label class="pf-field"><span>Confirm</span><input id="pf-password-2" type="password" placeholder="Repeat the password" /></label>
      <div class="pf-perms">
        <label><input type="checkbox" checked /> Allow printing</label>
        <label><input type="checkbox" checked /> Allow copying text</label>
        <label><input type="checkbox" /> Allow commenting</label>
        <label><input type="checkbox" /> Allow form filling</label>
      </div>
      <p class="pf-dialog-text">A production build would use AES-256 and honour author permissions;
      this LiteGUI demo keeps the flag on the document.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-protect-save>Set password</button>`,onMount:(e,t)=>{var a;(a=e.querySelector("[data-protect-save]"))==null||a.addEventListener("click",()=>{var o,i;const s=((o=e.querySelector("#pf-password"))==null?void 0:o.value)??"",n=((i=e.querySelector("#pf-password-2"))==null?void 0:i.value)??"";if(!s){y("Enter a password first","warning");return}if(s!==n){y("The passwords do not match","warning");return}q(),t(),y("Protection set on the document","success")})}})}function ma(){D({title:"Compress a PDF",subtitle:f().name,width:500,body:`
      <label class="pf-field"><span>Image quality</span>
        <select id="pf-compress-quality">
          <option value="high">High · keep colours</option>
          <option value="balanced" selected>Balanced · recommended</option>
          <option value="small">Small · 96 dpi, aggressive</option>
        </select>
      </label>
      <div class="pf-compare">
        <div><span>Before</span><strong>${ns(f())}</strong></div>
        <div><span>After</span><strong>~ 812 KB</strong></div>
        <div><span>Saved</span><strong>64%</strong></div>
      </div>
      <p class="pf-dialog-text">Compression keeps text, links and form fields; only image streams are
      re-encoded. This build previews the size without rewriting the file.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-compress>Compress</button>`,onMount:(e,t)=>{var a;(a=e.querySelector("[data-compress]"))==null||a.addEventListener("click",()=>{t(),q(),y("Compression preview applied — no bytes changed in this demo","success")})}})}function os(){D({title:"Scan & OCR",subtitle:"Recognise text in a scanned page and make it searchable.",width:540,body:`
      <div class="pf-empty pf-empty-inline">
        ${d("scan",30)}
        <p>OCR is not part of this browser demo.</p>
        <span>The fields on page 10 are live, so you can still try tabbing through a real form.</span>
      </div>
      <label class="pf-field"><span>Language</span><select><option>English</option><option>German</option><option>Japanese</option></select></label>
      <div class="pf-compare"><div><span>Pages</span><strong>${f().pages.length}</strong></div><div><span>Engine</span><strong>Built-in</strong></div><div><span>Output</span><strong>Searchable PDF</strong></div></div>
    `,footer:'<button type="button" class="pf-btn pf-btn-primary" data-dialog-close>Close</button>'})}function is(){D({title:"Redact a PDF",subtitle:"Remove content permanently, not just cover it.",width:520,body:`<p class="pf-dialog-text">Redaction removes the pixels and the text underneath. Drawing a black
    bar over a line leaves the text extractable, which is why the workbench treats redaction as a
    document operation rather than an annotation.</p>
    <div class="pf-callout">${d("info",16)} <span>The demo can mark a region but does not rewrite
    the content streams.</span></div>`,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-redact>Mark for redaction</button>`,onMount:(e,t)=>{var a;(a=e.querySelector("[data-redact]"))==null||a.addEventListener("click",()=>{t(),q(),y("Region marked — redaction is a study in this demo")})}})}function rs(){D({title:"Add a stamp",subtitle:`Page ${u+1} · ${f().pages[u].title}`,width:480,body:`<div class="pf-stamp-grid">
      ${["APPROVED","REVIEWED","DRAFT","CONFIDENTIAL"].map(e=>`<button type="button" class="pf-stamp-choice" data-stamp="${e}">${e}</button>`).join("")}
    </div>
    <p class="pf-dialog-text">Stamps are annotations, not part of the page content, so they can be
    switched off with the annotation layer.</p>`,footer:'<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>',onMount:(e,t)=>{e.querySelectorAll("[data-stamp]").forEach(a=>{a.addEventListener("click",()=>{Ht("textbox",{pageId:f().pages[u].id,body:`Stamp: ${a.dataset.stamp}`}),t(),I("comments"),y(`${a.dataset.stamp} stamp added`,"success")})})}})}function ls(){D({title:"Use a certificate",subtitle:"Sign the document with a digital certificate.",width:500,body:`<div class="pf-empty pf-empty-inline">${d("certificate",30)}<p>No certificate is
    configured in this demo.</p><span>A desktop build reads the OS certificate store; the browser
    demo stops at the form and signature fields on page 10.</span></div>`,footer:'<button type="button" class="pf-btn pf-btn-primary" data-dialog-close>Close</button>'})}function _t(){D({title:"Print",subtitle:f().name,width:500,body:`
      <label class="pf-field"><span>Pages</span><input id="pf-print-range" type="text" value="1-${f().pages.length}" /></label>
      <label class="pf-field"><span>Scale</span><select><option>Fit to printable area</option><option>Actual size</option></select></label>
      <div class="pf-compare"><div><span>Paper</span><strong>US Letter</strong></div><div><span>Layout</span><strong>${he==="two"?"Two-up":"One page"}</strong></div><div><span>Copies</span><strong>1</strong></div></div>
      <p class="pf-dialog-text">Printing from a browser demo opens the system dialog. The PDF export
      path is the reliable way to produce a file.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-print-export>Export instead</button>`,onMount:(e,t)=>{var a;(a=e.querySelector("[data-print-export]"))==null||a.addEventListener("click",()=>{t(),ct()})}})}function cs(){D({title:"Preferences",subtitle:"Settings are local to this demo session.",width:520,body:`
      <label class="pf-field"><span>Appearance</span>
        <select id="pf-pref-theme"><option value="light"${ee==="light"?" selected":""}>Light</option><option value="dark"${ee==="dark"?" selected":""}>Dark</option></select>
      </label>
      <label class="pf-field"><span>Default layout</span>
        <select id="pf-pref-layout">${Tt.map(e=>`<option value="${e.id}"${he===e.id?" selected":""}>${e.label}</option>`).join("")}</select>
      </label>
      <label class="pf-field pf-check-field"><input id="pf-pref-banner" type="checkbox"${ke?" checked":""} /> <span>Hide the form-field banner</span></label>
      <p class="pf-dialog-text">Preferences affect panels and rendering only; the document is untouched.</p>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-dialog-close>Cancel</button>
      <button type="button" class="pf-btn pf-btn-primary" data-pref-save>Apply</button>`,onMount:(e,t)=>{var a;(a=e.querySelector("[data-pref-save]"))==null||a.addEventListener("click",()=>{var o,i,l;const s=(o=e.querySelector("#pf-pref-theme"))==null?void 0:o.value,n=(i=e.querySelector("#pf-pref-layout"))==null?void 0:i.value;ke=((l=e.querySelector("#pf-pref-banner"))==null?void 0:l.checked)??ke,(s==="dark"||s==="light")&&Pt(s),(n==="continuous"||n==="single"||n==="two")&&Le(n),je(),t(),y("Preferences applied","success")})}})}function jt(){D({title:"Keyboard shortcuts",width:560,body:`<table class="pf-shortcut-table"><tbody>${[["⌘K / Ctrl K","Command palette"],["⌘F / Ctrl F","Find in document"],["⌘G / ⇧⌘G","Next / previous match"],["⌘S / ⇧⌘S","Save / save a copy"],["⌘Z / ⇧⌘Z","Undo / redo"],["⌘O","Open a document"],["⌘W","Close the current document"],["⌘+ / ⌘−","Zoom in / out"],["⌘0 / ⌘1 / ⌘9","Actual size / fit width / fit page"],["V · H · T · S","Select · hand · text · snapshot"],["X · U · D · E","Text box · highlight · draw · erase"],["F4","Toggle the side panel"],["⇧F4","Toggle the tools panel"],["Esc","Close menus, palette and find"],["PageUp / PageDown","Previous / next page"]].map(t=>`<tr><td><kbd>${t[0]}</kbd></td><td>${t[1]}</td></tr>`).join("")}</tbody></table>`,footer:'<button type="button" class="pf-btn pf-btn-primary" data-dialog-close>Done</button>'})}function ps(){D({title:"Navigation guide",width:540,body:`
      <div class="pf-guide">
        <p><strong>Read.</strong> Continuous, single-page and two-up layouts; Read mode hides the
        panels and fits the pages side by side.</p>
        <p><strong>Find.</strong> Type in the find bar: every match is highlighted in the page, and
        ⌘G steps through them in reading order.</p>
        <p><strong>Comment.</strong> Select text on a page to get the popover. Highlights are anchored
        to the exact phrase and survive page reordering.</p>
        <p><strong>Organize.</strong> The grid lets you rotate, delete, insert, duplicate and drag pages.
        Every change is one undo step.</p>
        <p><strong>Export.</strong> “Export a PDF” builds a real PDF with the current page order and
        rotation.</p>
      </div>
    `,footer:'<button type="button" class="pf-btn pf-btn-primary" data-dialog-close>Close</button>'})}function ds(){D({title:"About PdfCraft",width:520,body:`
      <div class="pf-about">
        <span class="pf-about-mark">◼</span>
        <h3>PdfCraft <em>for LiteGUI</em></h3>
        <p>A PDF workbench study built with LiteGUI: read, search, organize, comment, split, combine and
        export a specimen document — all rendered in the browser with no PDF engine.</p>
        <p class="pf-about-fine">Design reference: <a href="https://getartcraft.com/apps/pdfcraft" target="_blank" rel="noreferrer">PdfCraft</a>
        by ArtCraft (open source, MIT/Apache-2.0). This is an independent LiteGUI demo, not an official
        PdfCraft build; the showcase pages are original and generated procedurally.</p>
        <div class="pf-about-meta"><span>Version 0.1.0 · demo</span><span>US Letter · 13 pages</span></div>
      </div>
    `,footer:`<button type="button" class="pf-btn pf-btn-ghost" data-about-shortcuts>Keyboard shortcuts</button>
      <button type="button" class="pf-btn pf-btn-primary" data-dialog-close>Close</button>`,onMount:(e,t)=>{var a;(a=e.querySelector("[data-about-shortcuts]"))==null||a.addEventListener("click",()=>{t(),jt()})}})}function us(){de=!de,de&&W==="read"&&(W="all"),j(),xe(),da()}function hs(){E=!E,j(),x()}function ba(){ue=!ue,j(),je(),x(),P(ue?"Form fields highlighted":"Form field highlight off",1600)}function fs(){var t;const e=f();Q("Clear form");for(const a of e.fields)e.values[a.id]=a.type==="checkbox"||a.type==="radio"?!1:a.type==="select"?((t=a.options)==null?void 0:t[0])??"":"";q(),te(),x(),y("Form cleared","success")}function bo(){const e=S.querySelector(`.pf-page-wrap[data-page-index="${u}"] .pg-body`);if(!e)return;const t=document.createRange();t.selectNodeContents(e);const a=window.getSelection();a==null||a.removeAllRanges(),a==null||a.addRange(t)}let we=null;function $t(){we==null||we.remove(),we=null}function vo(e,t,a){$t();const s=document.createElement("div");s.className="pf-selpop",s.innerHTML=`
    <button type="button" data-sel="highlight"><span class="pf-sel-swatch is-yellow"></span>Highlight</button>
    <button type="button" data-sel="underline"><span class="pf-sel-swatch is-blue"></span>Underline</button>
    <button type="button" data-sel="note">${d("comment",14)} Note</button>
    <button type="button" data-sel="copy">${d("copy",14)} Copy</button>
  `,document.body.appendChild(s);const n=s.offsetWidth,o=Math.min(window.innerWidth-n-12,Math.max(12,a.left+a.width/2-n/2)),i=a.top>76?a.top-s.offsetHeight-10:a.bottom+10;s.style.left=`${o}px`,s.style.top=`${i}px`,we=s,s.addEventListener("click",l=>{var c,g,b;const p=l.target.closest("[data-sel]");if(!p)return;const r=p.dataset.sel;if(r==="copy")(c=navigator.clipboard)==null||c.writeText(e).catch(()=>{}),y("Copied to the clipboard");else if(r==="note")(g=window.getSelection())==null||g.removeAllRanges(),qt({pageId:t,quote:e});else{const k=Ht(r==="underline"?"underline":"highlight",{quote:e});(b=window.getSelection())==null||b.removeAllRanges(),I("comments"),y(`${r==="underline"?"Underline":"Highlight"} added`,"success"),window.setTimeout(()=>nt(k.id),120)}$t()})}let Z=null,ye=null;function yo(e,t){var c;const a=t.querySelector(".pg-sheet, .pg-cover");if(!a)return;const s=a.getBoundingClientRect(),n=t.dataset.pageId;if(!n)return;const o=(e.clientX-s.left)/s.width*He,i=(e.clientY-s.top)/s.height*Je;if(Z={pageId:n,path:`M${o.toFixed(1)} ${i.toFixed(1)}`,points:[[o,i]]},t.querySelector(".pf-ink"))return;const p=document.createElementNS("http://www.w3.org/2000/svg","svg");p.setAttribute("class","pf-ink"),p.setAttribute("viewBox",`0 0 ${He} ${Je}`),p.setAttribute("preserveAspectRatio","none");const r=document.createElementNS("http://www.w3.org/2000/svg","path");r.setAttribute("fill","none"),r.setAttribute("stroke",Gn),r.setAttribute("stroke-width","2.4"),r.setAttribute("stroke-linecap","round"),r.setAttribute("d",Z.path),p.appendChild(r),(c=t.querySelector(".pf-page-turn"))==null||c.appendChild(p),Z.pageId=n}ja.addEventListener("click",e=>{const t=e.target.closest("[data-close-doc]");if(t){e.stopPropagation(),Dt(Number(t.dataset.closeDoc));return}const a=e.target.closest("[data-doc-index]");a&&co(Number(a.dataset.docIndex))});Va.addEventListener("click",e=>{const t=e.target.closest("[data-persona]");t&&ua(t.dataset.persona)});Ua.addEventListener("click",e=>{var a;if(e.target.closest("[data-tools-close]")){de=!1,j();return}const t=e.target.closest("[data-tool]");if(t){if(t.dataset.tool==="more"){qe=!qe,xe();return}(a=Ka().find(s=>s.id===t.dataset.tool))==null||a.action()}});Ga.addEventListener("click",e=>{const t=e.target.closest("[data-rail-tool]");t&&Y(t.dataset.railTool)});Wa.addEventListener("click",e=>{const t=e.target.closest("[data-side-tab]");if(!t)return;const a=t.dataset.sideTab;if(E&&C===a){E=!1,j(),x();return}I(a)});M("#pf-menu").addEventListener("click",e=>{fo(e.currentTarget)});M("#pf-cmdsearch").addEventListener("click",()=>as());M("#pf-open").addEventListener("click",zt);M("#pf-help").addEventListener("click",ps);M("#pf-discord").addEventListener("click",()=>{y("ArtCraft community — discord.gg/artcraft (demo link)")});M("#pf-theme").addEventListener("click",()=>Pt(ee==="dark"?"light":"dark"));M("#pf-save").addEventListener("click",lt);M("#pf-print").addEventListener("click",_t);M("#pf-recents").addEventListener("click",ss);document.addEventListener("mousedown",e=>{const t=e.target;we&&!we.contains(t)&&$t()});K.addEventListener("scroll",()=>{window.requestAnimationFrame(lo)});S.addEventListener("mousedown",e=>{const t=e.target;if(t.closest("input, select, textarea, button, label"))return;const a=t.closest(".pf-page-wrap");if(!a)return;const s=Number(a.dataset.pageIndex);if(Ae==="hand"){ye={x:e.clientX,y:e.clientY,left:K.scrollLeft,top:K.scrollTop},pa.classList.add("is-panning");return}if(Ae==="ink"){e.preventDefault(),yo(e,a);return}s!==u&&(u=s,Ee(),ge(),ae(),C==="pages"&&E&&x())});S.addEventListener("click",e=>{const t=e.target;if(t.closest("input, select, textarea, button, label"))return;const a=t.closest(".pg-annot");if(a!=null&&a.dataset.commentId){nt(a.dataset.commentId),I("comments");return}if(Ae==="eraser"){const s=t.closest(".pf-page-wrap"),n=s?f().comments.find(o=>s.querySelector(`[data-comment-id="${o.id}"]`)):void 0;n&&ts(n.id);return}if(Ae==="textbox"){const s=t.closest(".pf-page-wrap");s&&qt({pageId:s.dataset.pageId})}});S.addEventListener("pointermove",e=>{if(Z){const t=S.querySelector(`.pf-page-wrap[data-page-id="${Z.pageId}"]`),a=t==null?void 0:t.querySelector(".pg-sheet, .pg-cover");if(!a)return;const s=a.getBoundingClientRect(),n=(e.clientX-s.left)/s.width*He,o=(e.clientY-s.top)/s.height*Je;Z.path+=` L${n.toFixed(1)} ${o.toFixed(1)}`;const i=S.querySelector(`.pf-page-wrap[data-page-id="${Z.pageId}"] .pf-ink path`);i==null||i.setAttribute("d",Z.path)}});window.addEventListener("pointermove",e=>{ye&&(K.scrollLeft=ye.left-(e.clientX-ye.x),K.scrollTop=ye.top-(e.clientY-ye.y))});window.addEventListener("pointerup",()=>{if(ye&&(ye=null,pa.classList.remove("is-panning")),Z){const e=Qt.get(Z.pageId)??[];e.push(Z.path),Qt.set(Z.pageId,e),Z=null,q(),P("Ink stroke added",1600)}});document.addEventListener("mouseup",e=>{e.target instanceof Element&&e.target.closest(".pf-side, .pf-dialog, .pf-popup, .pf-palette, .pf-selpop, .pf-findbar, .pf-dock")||window.setTimeout(()=>{var n;const t=zn();if(!t)return;if(Ae==="highlight"){const o=Ht("highlight",{quote:t.text,pageId:t.pageId});(n=window.getSelection())==null||n.removeAllRanges(),I("comments"),y("Highlight added","success"),window.setTimeout(()=>nt(o.id),100);return}const a=window.getSelection();if(!(a!=null&&a.rangeCount))return;const s=a.getRangeAt(0).getBoundingClientRect();s.width===0&&s.height===0||vo(t.text,t.pageId,s)},0)});document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(we){$t();return}if(!rt.hidden){es();return}it(),H&&Qa()}});Ne.addEventListener("click",e=>{var m;const t=e.target;if(t.closest("[data-side-close]")){E=!1,j(),x();return}if(t.closest("[data-add-comment]")){qt({pageId:f().pages[u].id});return}if(t.closest("[data-open-organizer]")){tt();return}if(t.closest("[data-highlight-fields]")){ba();return}if(t.closest("[data-clear-form]")){fs();return}const a=t.closest("[data-comment-reply]");if(a){Fe=a.dataset.commentReply??null,x(),(m=Ne.querySelector("[data-reply-input]"))==null||m.focus();return}if(t.closest("[data-reply-cancel]")){Fe=null,x();return}const s=t.closest("[data-reply-submit]");if(s){const h=Ne.querySelector("[data-reply-input]"),T=(h==null?void 0:h.value.trim())??"";if(!T){y("Write a reply first","warning");return}const V=f().comments.find(R=>R.id===s.dataset.replySubmit);if(!V)return;Q("Reply to comment"),V.replies.push({id:v("reply"),author:"You",initials:"YO",date:Fa(),body:T}),Fe=null,q(),x(),y("Reply added","success");return}const n=t.closest("[data-comment-resolve]");if(n){const h=f().comments.find(T=>T.id===n.dataset.commentResolve);if(!h)return;Q(h.resolved?"Reopen comment":"Resolve comment"),h.resolved=!h.resolved,q(),x();return}const o=t.closest("[data-comment-menu]");if(o){const h=o.getBoundingClientRect(),T=o.dataset.commentMenu;Qe(h.right-180,h.bottom+4,[{label:"Go to page",action:()=>nt(T)},{label:"Copy quote",action:()=>{var R;const V=f().comments.find(be=>be.id===T);V!=null&&V.quote&&((R=navigator.clipboard)==null||R.writeText(V.quote).catch(()=>{})),y("Quote copied")}},{separator:!0},{label:"Delete comment",action:()=>ts(T)}]);return}const i=t.closest("[data-comment]");if(i&&!t.closest("button, textarea")){nt(i.dataset.comment);return}const l=t.closest("[data-page-index]");if(l){A(Number(l.dataset.pageIndex));return}const p=t.closest("[data-page-menu]");if(p){const h=Number(p.dataset.pageMenu),T=p.getBoundingClientRect();Qe(T.right-180,T.bottom+4,[{label:"Go to page",action:()=>A(h)},{label:"Rotate clockwise",action:()=>{u=h,Me(1)}},{label:"Duplicate page",action:()=>{u=h,Nt()}},{separator:!0},{label:"Delete page",action:()=>{u=h,Ft()}}]);return}const r=t.closest("[data-bm-toggle]");if(r){const h=r.dataset.bmToggle;Ze.has(h)?Ze.delete(h):Ze.add(h),x();return}const c=t.closest("[data-bm]");if(c){const h=f().bookmarks.find(T=>T.id===c.dataset.bm);if(!h)return;if(za=h.id,h.pageId){const T=ze(h.pageId);T>=0&&A(T)}x();return}const g=t.closest("[data-layer-toggle]");if(g){const h=g.dataset.layerToggle;Ce[h]=!Ce[h],j(),x();return}const b=t.closest("[data-field-jump]");if(b){const h=b.dataset.fieldJump,T=f().fields.find(R=>R.id===h);if(!T)return;const V=ze(T.pageId);A(V),window.setTimeout(()=>{const R=S.querySelector(`[data-field="${h}"]`);R==null||R.focus(),R==null||R.scrollIntoView({block:"center",behavior:"smooth"})},420);return}const k=t.closest("[data-search-hit]");if(k){ie=Number(k.dataset.searchHit);const h=O[ie];if(!h)return;Da(S),h.mark.classList.add("is-current"),u=h.pageIndex,Ee(),ge(),ae(),St(h.mark),x()}});Ne.addEventListener("input",e=>{const t=e.target;t.id==="pf-side-search"&&(fe=t.value,Be.value=fe,vt||(vt=!0,rt.hidden=!1),Xa())});Be.addEventListener("input",()=>{fe=Be.value,Xa()});M("#pf-find-prev").addEventListener("click",()=>at(-1));M("#pf-find-next").addEventListener("click",()=>at(1));M("#pf-find-close").addEventListener("click",es);Ct.addEventListener("click",e=>{const t=e.target.closest("[data-dock]");if(!t)return;const a=t.dataset.dock;if(a==="prev")A(u-1);else if(a==="next")A(u+1);else if(a==="zoom-in")$e(.1);else if(a==="zoom-out")$e(-.1);else if(a==="fit")Xe();else if(a==="rotate")Me(1);else if(a==="find")Ot();else if(a==="zoom-menu"){const s=t.getBoundingClientRect();Qe(s.left-70,s.top-220,[{label:"Actual size",shortcut:"⌘0",action:It},{label:"Fit width",shortcut:"⌘1",action:At},{label:"Fit page",shortcut:"⌘9",action:Xe},{separator:!0},...[.5,.75,1,1.25,1.5,2].map(n=>({label:`${Math.round(n*100)}%`,checked:Math.abs(re-n)<.01,action:()=>Ie(n)}))])}});Ct.addEventListener("change",e=>{const t=e.target;if(t.id!=="pf-page-input")return;const a=Number(t.value);Number.isFinite(a)&&A(a-1),t.value=String(u+1)});Ct.addEventListener("keydown",e=>{const t=e.target;if(t.id!=="pf-page-input"||e.key!=="Enter")return;e.preventDefault();const a=Number(t.value);Number.isFinite(a)&&A(a-1),t.blur()});Ye.addEventListener("click",e=>{const t=e.target;if(t.closest("[data-banner-highlight]")){ba();return}t.closest("[data-banner-close]")&&(ke=!0,je())});X.addEventListener("click",e=>{var s;const t=e.target,a=(s=t.closest("[data-org]"))==null?void 0:s.dataset.org;if(a==="rotate-cw")Me(1);else if(a==="rotate-ccw")Me(-1);else if(a==="delete")Ft();else if(a==="insert")et();else if(a==="duplicate")Nt();else if(a==="move-left")yt(-1);else if(a==="move-right")yt(1);else if(a==="extract")ot(Se());else if(a==="done"||a==="close")Qa();else{const n=t.closest("[data-org-page]");if(!n)return;const o=n.dataset.orgPage,i=ze(o),l=e.metaKey||e.ctrlKey;if(e.shiftKey&&u>=0){const r=Math.min(u,i),c=Math.max(u,i);B=new Set(f().pages.slice(r,c+1).map(g=>g.id))}else l?B.has(o)?B.delete(o):B.add(o):(!B.has(o)||B.size>1)&&(B=new Set([o]));u=i,me(),te()}});X.addEventListener("dragstart",e=>{var a;const t=e.target.closest("[data-org-page]");t&&(Te=t.dataset.orgPage??null,t.classList.add("is-dragging"),(a=e.dataTransfer)==null||a.setData("text/plain",Te??""))});X.addEventListener("dragover",e=>{e.preventDefault();const t=e.target.closest("[data-org-page]");X.querySelectorAll(".pf-org-card.is-drop").forEach(a=>a.classList.remove("is-drop")),t&&t.dataset.orgPage!==Te&&t.classList.add("is-drop")});X.addEventListener("dragleave",e=>{const t=e.target.closest("[data-org-page]");t==null||t.classList.remove("is-drop")});X.addEventListener("drop",e=>{e.preventDefault(),X.querySelectorAll(".pf-org-card.is-drop, .pf-org-card.is-dragging").forEach(l=>l.classList.remove("is-drop","is-dragging"));const t=e.target.closest("[data-org-page]");if(!t||!Te)return;const a=t.dataset.orgPage,s=f(),n=s.pages.findIndex(l=>l.id===Te),o=s.pages.findIndex(l=>l.id===a);if(n<0||o<0||n===o){Te=null;return}Q("Reorder pages");const[i]=s.pages.splice(n,1);s.pages.splice(o,0,i),u=o,Te=null,q(),me(),te(),x()});S.addEventListener("input",e=>{const t=e.target.closest("[data-field]");if(!t)return;const a=t.dataset.field;if(!a)return;const s=f();if(t instanceof HTMLInputElement&&(t.type==="checkbox"||t.type==="radio"))if(t.type==="radio"&&t.name){const n=Array.from(S.querySelectorAll(`input[type="radio"][name="${t.name}"]`));for(const o of n){const i=o.dataset.field;i&&(s.values[i]=o===t)}}else s.values[a]=t.checked;else s.values[a]=t.value;s.dirty=!0,Lt(),C==="fields"&&E&&x()});document.addEventListener("keydown",e=>{const a=e.target.closest("input, textarea, select, [contenteditable]"),s=e.metaKey||e.ctrlKey,n=e.key.toLowerCase();if(s&&n==="k"){e.preventDefault(),as();return}if(s&&n==="f"){e.preventDefault(),Ot();return}if(s&&n==="g"){e.preventDefault(),at(e.shiftKey?-1:1);return}if(s&&n==="s"){e.preventDefault(),e.shiftKey?ha():lt();return}if(s&&n==="o"){e.preventDefault(),zt();return}if(s&&n==="w"){e.preventDefault(),Dt(_);return}if(s&&n==="z"){if(a)return;e.preventDefault(),e.shiftKey?ca():la();return}if(s&&n==="p"){e.preventDefault(),_t();return}if(s&&(n==="="||n==="+")){e.preventDefault(),$e(.1);return}if(s&&n==="-"){e.preventDefault(),$e(-.1);return}if(s&&n==="0"){e.preventDefault(),It();return}if(s&&n==="1"){e.preventDefault(),At();return}if(s&&n==="9"){e.preventDefault(),Xe();return}if(!a){if(e.key==="F4"){e.preventDefault(),e.shiftKey?us():hs();return}if(n==="?"){e.preventDefault(),jt();return}n==="v"?Y("select"):n==="h"?Y("hand"):n==="t"?Y("text"):n==="s"?Y("snapshot"):n==="x"?Y("textbox"):n==="u"?Y("highlight"):n==="d"?Y("ink"):n==="e"?Y("eraser"):e.key==="PageDown"?(e.preventDefault(),A(u+1)):e.key==="PageUp"&&(e.preventDefault(),A(u-1))}});le();window.requestAnimationFrame(()=>{const e=K.clientWidth-120;re=Math.min(1.05,Math.max(.5,e/He)),S.style.setProperty("--pf-zoom",String(re)),ge(),ae(),A(0,!1)});P(ia());
