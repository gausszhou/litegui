import{D as k}from"./DockPanel.BkBhPWUS.js";import{d as b,v as f,$ as y,o as _,c as C,j as d,k as m,t as c,p as l}from"./framework.B95jH3Cp.js";import"./theme.B1fU9lR_.js";const g={class:"doc-demo"},h={class:"doc-demo-actions"},w={class:"doc-demo-hint"},H=b({__name:"basic",setup(z){const n=l(),t=l("拖动分隔条改尺寸，点右上角折叠"),i=l(!1),r=l(300);let e=null;const v={properties:"Properties",layers:"Layers",history:"History"};function p(s){return s==="layers"?`<div class="doc-demo-dock-list">
      <div class="doc-demo-dock-row is-active"><span class="doc-demo-dock-dot"></span>Page frame</div>
      <div class="doc-demo-dock-row"><span class="doc-demo-dock-dot"></span>Hero image</div>
      <div class="doc-demo-dock-row"><span class="doc-demo-dock-dot"></span>Caption</div>
    </div>`:s==="history"?`<div class="doc-demo-dock-list">
      <div class="doc-demo-dock-row">Move frame</div>
      <div class="doc-demo-dock-row">Set fill</div>
      <div class="doc-demo-dock-row">Open document</div>
    </div>`:`<div class="doc-demo-dock-props">
    <label class="doc-demo-dock-field"><span>X</span><input value="1p6" /></label>
    <label class="doc-demo-dock-field"><span>Y</span><input value="0p9" /></label>
    <label class="doc-demo-dock-field"><span>W</span><input value="24p0" /></label>
    <label class="doc-demo-dock-field"><span>H</span><input value="18p3" /></label>
  </div>`}return f(()=>{var s;e=new k({side:"right",size:300,minSize:200,maxSize:420,tabs:[{id:"properties",label:"Properties"},{id:"layers",label:"Layers"},{id:"history",label:"History"}],activeTab:"properties",renderTab:o=>p(o),onTabChange:o=>t.value=`切到 ${v[o]??o}`,onResize:o=>{r.value=o,t.value=`尺寸 ${o}px`},onCollapse:o=>{i.value=o,t.value=o?"已折叠":"已展开"}}),e.root.classList.add("doc-demo-dock"),(s=n.value)==null||s.append(e.root),e.extra.textContent="Demo document",e.setContent(p("properties"))}),y(()=>{e==null||e.destroy(),e=null}),(s,o)=>(_(),C("div",g,[d("div",h,[d("button",{type:"button",class:"doc-demo-btn",onClick:o[0]||(o[0]=u=>{var a;return(a=m(e))==null?void 0:a.toggleCollapsed()})},c(i.value?"展开":"折叠"),1),d("button",{type:"button",class:"doc-demo-btn",onClick:o[1]||(o[1]=u=>{var a;return(a=m(e))==null?void 0:a.setSize(300)})},"重置尺寸"),d("span",w,"尺寸 "+c(r.value)+"px · "+c(t.value),1)]),d("div",{ref_key:"host",ref:n,class:"doc-demo-dock-stage"},null,512),o[2]||(o[2]=d("p",{class:"doc-demo-hint"}," 标签栏、内容缓存、拖拽分隔条与折叠都在组件里；应用只提供「某个标签渲染什么」。双击分隔条恢复初始尺寸。 ",-1))]))}});export{H as default};
