import{D as p}from"./DockPanel.CQpyF_6O.js";import{d as u,v,$ as b,o as f,c as k,j as s,k as r,t as _,p as l}from"./framework.B95jH3Cp.js";import"./theme.B5aEf8We.js";const y={class:"doc-demo"},z={class:"doc-demo-actions"},x={class:"doc-demo-hint"},w=u({__name:"bottom",setup(C){const n=l(),a=l(150),i=l("拖动顶部那条分隔条改高度");let o=null;function c(d){return d==="undo"?`<div class="doc-demo-dock-list">
      <div class="doc-demo-dock-row">录制人声</div>
      <div class="doc-demo-dock-row">调整推子</div>
      <div class="doc-demo-dock-row">添加混响</div>
    </div>`:`<div class="doc-demo-dock-props">
    <label class="doc-demo-dock-field"><span>小节</span><input value="1.1" /></label>
    <label class="doc-demo-dock-field"><span>速度</span><input value="120" /></label>
    <label class="doc-demo-dock-field"><span>拍号</span><input value="4/4" /></label>
    <label class="doc-demo-dock-field"><span>音色</span><input value="Grand" /></label>
  </div>`}return v(()=>{var d;o=new p({side:"bottom",size:a.value,minSize:110,maxSize:220,tabs:[{id:"midi",label:"MIDI Editor"},{id:"undo",label:"Undo History"}],renderTab:e=>c(e),onResize:e=>{a.value=e,i.value=`高度 ${e}px`}}),o.root.classList.add("doc-demo-dock"),(d=n.value)==null||d.append(o.root),o.extra.textContent="Session: Demo",o.setContent(c("midi"))}),b(()=>{o==null||o.destroy(),o=null}),(d,e)=>(f(),k("div",y,[s("div",z,[s("button",{type:"button",class:"doc-demo-btn",onClick:e[0]||(e[0]=m=>{var t;return(t=r(o))==null?void 0:t.setSize(150)})},"setSize(150)"),s("button",{type:"button",class:"doc-demo-btn",onClick:e[1]||(e[1]=m=>{var t;return(t=r(o))==null?void 0:t.toggleCollapsed()})},"折叠 / 展开"),s("span",x,_(i.value),1)]),s("div",{ref_key:"host",ref:n,class:"doc-demo-dock-stage",style:{"flex-direction":"column"}},null,512),e[2]||(e[2]=s("p",{class:"doc-demo-hint"},' 底部停靠：`side: "bottom"` 时尺寸是高度，分隔条在顶部、拖拽方向也换成纵向；折叠后只剩标题条。 ',-1))]))}});export{w as default};
