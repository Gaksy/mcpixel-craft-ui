<script setup lang="ts">
/** Pixel listbox shared by direct options and the native-option compatibility adapter. */
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from "vue";
import type { Variant, Size, State, Appearance } from "../CommonStyleEnum";
defineOptions({ name: "McPixelSelect" });
export interface SelectOption { value: any; label: string; disabled?: boolean; group?: string; groupKey?: string }
interface Props {
  appearance?: Appearance; block?: boolean; disabled?: boolean; size?: Size; state?: State; variant?: Variant;
  modelValue?: any; options?: SelectOption[] | string[]; placeholder?: string; id?: string; name?: string;
  maxPanelHeight?: number; multiple?: boolean; ariaLabel?: string; ariaLabelledby?: string; ariaDescribedby?: string; required?: boolean; dataTestid?: string; ariaInvalid?: string | boolean;
}
const props = withDefaults(defineProps<Props>(), {appearance: "light", block: false, disabled: false, size: "medium", state: "general",
  variant: "secondary", modelValue: "", options: () => [], placeholder: "", id: "", name: "", maxPanelHeight: 320, multiple: false});
const emit = defineEmits<{ (e: "update:modelValue", value: any): void; (e: "change", value: any): void }>();
const open=ref(false), activeIndex=ref(-1);
const triggerRef=ref<HTMLButtonElement|null>(null), rootRef=ref<HTMLElement|null>(null), panelRef=ref<HTMLElement|null>(null);
const panelStyle=ref<Record<string,string>>({});
const panelHost=shallowRef<string|Element>('body');
const uid="mc-select-"+useId().replace(/[^a-zA-Z0-9_-]/g, "");
const normalized=computed<SelectOption[]>(()=>(props.options??[]).map(opt=>typeof opt==="string"?{value:opt,label:opt}:opt));
function equal(a:any,b:any) { return Object.is(a,b); }
function isSelected(opt:SelectOption) { return props.multiple ? Array.isArray(props.modelValue)&&props.modelValue.some(v=>equal(v,opt.value)) : equal(opt.value,props.modelValue); }
const selected=computed(()=>normalized.value.filter(isSelected));
const displayLabel=computed(()=>selected.value.length?selected.value.map(o=>o.label).join(", "):props.placeholder);
const groups=computed(()=>{
  const out:{key:string;label?:string;items:{option:SelectOption;index:number}[]}[]=[];
  normalized.value.forEach((option,index)=>{
    const key=option.groupKey??option.group??"";
    let last=out[out.length-1];
    if(!last||last.key!==key) {last={key,label:option.group,items:[]};out.push(last);}
    last.items.push({option,index});
  });
  return out;
});
function updatePanelPosition() {
  const trigger=triggerRef.value,panel=panelRef.value;if(!trigger||!panel)return;
  const r=trigger.getBoundingClientRect();
  if(!trigger.getClientRects().length||r.bottom<=0||r.top>=window.innerHeight){close();return;}
  const below=Math.max(0,window.innerHeight-r.bottom-8),above=Math.max(0,r.top-8);
  const width=Math.min(Math.max(120,r.width),window.innerWidth-16);
  panel.style.width=`${width}px`;
  const computed=getComputedStyle(panel),natural=panel.scrollHeight+parseFloat(computed.borderTopWidth||'0')+parseFloat(computed.borderBottomWidth||'0');
  const up=below<Math.min(natural,props.maxPanelHeight||320)&&above>below;
  const height=Math.max(0,Math.min(props.maxPanelHeight||320,up?above:below));
  const actual=Math.min(natural,height);
  const left=Math.max(8,Math.min(r.left,window.innerWidth-width-8)),top=up?Math.max(8,r.top-actual-2):r.bottom+2;
  const style={position:"fixed",left:`${left}px`,top:`${top}px`,width:`${width}px`,maxHeight:`${height}px`,overflowY:"auto",zIndex:"12500",visibility:"visible",margin:"0"};
  Object.assign(panel.style,style);
  // Backdrop filters and native dialogs can establish a fixed-position containing block.
  // Translate viewport coordinates into that block instead of assuming body coordinates.
  const placed=panel.getBoundingClientRect();
  style.left=`${left+(left-placed.left)}px`;style.top=`${top+(top-placed.top)}px`;
  Object.assign(panel.style,style);panelStyle.value=style;
}
function scrollActive() { nextTick(()=>document.getElementById(`${uid}-option-${activeIndex.value}`)?.scrollIntoView({block:"nearest"})); }
function firstEnabled(last=false) { const values=normalized.value; for(let i=last?values.length-1:0;last?i>=0:i<values.length;last?i--:i++)if(!values[i]?.disabled)return i;return -1; }
function openPanel(last=false) {
  if(props.disabled)return;panelHost.value=rootRef.value?.closest('dialog[open], .gk-mask')??'body';
  panelStyle.value={position:'fixed',top:'0',left:'0',maxHeight:'0',overflow:'hidden',visibility:'hidden'};open.value=true;
  const chosen=normalized.value.findIndex(o=>isSelected(o)&&!o.disabled);activeIndex.value=chosen>=0?chosen:firstEnabled(last);
  nextTick(()=>{updatePanelPosition();scrollActive();document.addEventListener("mousedown",onDocMouseDown,true);window.addEventListener("resize",updatePanelPosition);window.addEventListener("scroll",onScroll,true);});
}
function close(){open.value=false;document.removeEventListener("mousedown",onDocMouseDown,true);window.removeEventListener("resize",updatePanelPosition);window.removeEventListener("scroll",onScroll,true);}
function onScroll(event:Event){if(panelRef.value?.contains(event.target as Node))return;updatePanelPosition();}
function onDocMouseDown(event:MouseEvent){const node=event.target as Node;if(!rootRef.value?.contains(node)&&!panelRef.value?.contains(node))close();}
function toggle(){if(!props.disabled)open.value?close():openPanel();}
function pick(opt:SelectOption){
  if(props.disabled||opt.disabled)return;
  const previous=Array.isArray(props.modelValue)?props.modelValue:[];
  const value=props.multiple?(isSelected(opt)?previous.filter(v=>!equal(v,opt.value)):[...previous,opt.value]):opt.value;
  emit("update:modelValue",value);emit("change",value);if(!props.multiple)close();triggerRef.value?.focus();
}
function move(delta:number){
  const n=normalized.value.length;if(!n)return;
  let index=activeIndex.value;
  for(let i=0;i<n;i++){index=(index+delta+n)%n;if(!normalized.value[index]?.disabled){activeIndex.value=index;scrollActive();return;}}
}
let typeAhead="",typeTimer:ReturnType<typeof setTimeout>|undefined;
function onKeydown(event:KeyboardEvent){
  if(props.disabled)return;
  switch(event.key){
    case "Enter":case " ": event.preventDefault();if(!open.value)openPanel();else if(activeIndex.value>=0)pick(normalized.value[activeIndex.value]!);break;
    case "ArrowDown":event.preventDefault();open.value?move(1):openPanel();break;
    case "ArrowUp":event.preventDefault();open.value?move(-1):openPanel(true);break;
    case "Home":case "End":event.preventDefault();if(!open.value)openPanel();activeIndex.value=firstEnabled(event.key==="End");scrollActive();break;
    case "Escape":if(open.value){event.preventDefault();event.stopPropagation();close();}break;
    case "Tab":close();break;
    default:
      if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
        typeAhead+=event.key.toLocaleLowerCase();clearTimeout(typeTimer);typeTimer=setTimeout(()=>typeAhead="",700);
        const index=normalized.value.findIndex(o=>!o.disabled&&o.label.toLocaleLowerCase().startsWith(typeAhead));
        if(index>=0){if(!open.value)openPanel();activeIndex.value=index;scrollActive();}
      }
  }
}
watch(()=>props.modelValue,()=>{if(!props.multiple)close();},{deep:true});
watch(()=>props.disabled,value=>{if(value)close();});
watch(normalized,()=>{if(open.value){activeIndex.value=firstEnabled();nextTick(updatePanelPosition);}});
onBeforeUnmount(()=>{close();clearTimeout(typeTimer);});
defineExpose({focus:()=>triggerRef.value?.focus(),close});
</script>

<template>
  <div ref="rootRef" class="mc-pixel-select" :class="[`mc-pixel-select-appearance-${appearance}`,{'mc-pixel-select-block':block,'mc-pixel-select-open':open,'mc-pixel-select-disabled':disabled}]">
    <button ref="triggerRef" :id="id" :name="name" type="button" class="mc-pixel-select-trigger"
      :class="[`mc-pixel-select-size-${size}`,`mc-pixel-select-variant-${variant}`,`mc-pixel-select-state-${state}`,`mc-pixel-select-appearance-${appearance}`]"
      :disabled="disabled" role="combobox" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="uid"
      :aria-activedescendant="open&&activeIndex>=0?`${uid}-option-${activeIndex}`:undefined"
      :aria-label="ariaLabel" :aria-labelledby="ariaLabelledby" :aria-describedby="ariaDescribedby" :aria-required="required||undefined" :data-testid="dataTestid" :aria-invalid="ariaInvalid"
      @click="toggle" @keydown="onKeydown">
      <span class="mc-pixel-select-label" :class="{'is-placeholder':!selected.length}">{{ displayLabel }}</span>
      <span class="mc-pixel-select-caret" aria-hidden="true">▾</span>
    </button>
    <Teleport :to="panelHost">
      <ul v-if="open" :id="uid" ref="panelRef" class="mc-pixel-select-panel" :class="[`mc-pixel-select-appearance-${appearance}`,`mc-pixel-select-size-${size}`]"
        :style="panelStyle" role="listbox" :aria-label="ariaLabel" :aria-labelledby="ariaLabelledby" :aria-multiselectable="multiple||undefined" @mousedown.prevent>
        <li v-for="(group,g) in groups" :key="g" :role="group.label?'group':'presentation'" :aria-label="group.label" class="mc-pixel-select-group">
          <div v-if="group.label" class="mc-pixel-select-group-label" aria-hidden="true">{{ group.label }}</div>
          <ul role="presentation" class="mc-pixel-select-group-options">
            <li v-for="entry in group.items" :key="entry.index" :id="`${uid}-option-${entry.index}`" class="mc-pixel-select-option"
              :class="{'is-selected':isSelected(entry.option),'is-active':entry.index===activeIndex,'is-disabled':entry.option.disabled}"
              role="option" :aria-selected="isSelected(entry.option)" :aria-disabled="entry.option.disabled||undefined"
              @mouseenter="!entry.option.disabled&&(activeIndex=entry.index)" @click="pick(entry.option)">
              <span class="mc-pixel-select-check" aria-hidden="true">✓</span><span>{{ entry.option.label }}</span>
            </li>
          </ul>
        </li>
        <li v-if="!normalized.length" class="mc-pixel-select-empty" role="presentation">—</li>
      </ul>
    </Teleport>
  </div>
</template>

<style scoped>
.mc-pixel-select {
  position: relative;
  display: inline-block;
  vertical-align: middle;
}

.mc-pixel-select.mc-pixel-select-block {
  display: block;
  width: 100%;
}

/* ---------------- 触发器：外观对齐 McPixelInput ---------------- */

.mc-pixel-select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  font-family: var(--font-pixel-12-mono);
  font-weight: normal;
  letter-spacing: 0.5px;
  border-style: solid;
  border-width: 2px;
  border-radius: 0;
  outline: none;
  cursor: pointer;
  transition: background 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  text-align: left;
  padding-left: 8px;
  padding-right: 8px;
}

.mc-pixel-select-label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.mc-pixel-select-caret {
  flex: 0 0 auto;
  font-size: 0.8em;
  opacity: 0.8;
  transition: transform 0.15s ease;
}

.mc-pixel-select.mc-pixel-select-open .mc-pixel-select-caret {
  transform: rotate(180deg);
}

/* 尺寸与 McPixelInput 一致 */

.mc-pixel-select-trigger.mc-pixel-select-size-small {
  height: var(--mc-small-height);
  font-size: var(--mc-small-font-size);
  min-width: var(--mc-small-width);
}

.mc-pixel-select-trigger.mc-pixel-select-size-medium {
  height: var(--mc-medium-height);
  font-size: var(--mc-medium-font-size);
  min-width: var(--mc-medium-width);
}

.mc-pixel-select-trigger.mc-pixel-select-size-large {
  height: var(--mc-large-height);
  font-size: var(--mc-large-font-size);
  min-width: var(--mc-large-width);
}

/* ---------------- 深浅色（与 McPixelInput 同一套语义色） ---------------- */

.mc-pixel-select-trigger.mc-pixel-select-appearance-light {
  color: var(--mc-core-grey-6);
  background: var(--mc-core-grey-1);
}

.mc-pixel-select-trigger.mc-pixel-select-appearance-dark {
  color: var(--mc-core-grey-1);
  background: var(--mc-core-grey-4);
}

/* variant：边框取色（general / primary / secondary / danger） */

.mc-pixel-select-variant-general {
  border-color: var(--mc-vanilla-grey-5);
}

.mc-pixel-select-variant-general:hover:not(:disabled) {
  border-color: var(--mc-vanilla-grey-6);
}

.mc-pixel-select-variant-general:focus-visible,
.mc-pixel-select-open .mc-pixel-select-variant-general {
  border-color: var(--mc-vanilla-grey-6);
  box-shadow: 0 0 0 2px var(--mc-vanilla-grey-5);
}

.mc-pixel-select-variant-primary {
  border-color: var(--mc-vanilla-blue-6);
}

.mc-pixel-select-variant-primary:hover:not(:disabled) {
  border-color: var(--mc-vanilla-blue-5);
}

.mc-pixel-select-variant-primary:focus-visible,
.mc-pixel-select-open .mc-pixel-select-variant-primary {
  box-shadow: 0 0 0 2px var(--mc-vanilla-blue-2);
}

.mc-pixel-select-variant-secondary {
  border-color: var(--mc-core-green-6);
}

.mc-pixel-select-variant-secondary:hover:not(:disabled) {
  border-color: var(--mc-core-green-5);
}

.mc-pixel-select-variant-secondary:focus-visible,
.mc-pixel-select-open .mc-pixel-select-variant-secondary {
  box-shadow: 0 0 0 2px var(--mc-core-green-2);
}

.mc-pixel-select-variant-danger {
  border-color: var(--mc-dungeons-orange-6);
}

.mc-pixel-select-variant-danger:hover:not(:disabled) {
  border-color: var(--mc-dungeons-orange-5);
}

.mc-pixel-select-variant-danger:focus-visible,
.mc-pixel-select-open .mc-pixel-select-variant-danger {
  box-shadow: 0 0 0 2px var(--mc-dungeons-orange-2);
}

/* state */

.mc-pixel-select-state-success {
  box-shadow: var(--mc-state-box-shadow-success);
}

.mc-pixel-select-state-error {
  box-shadow: var(--mc-state-box-shadow-error);
}

.mc-pixel-select-state-warning {
  box-shadow: var(--mc-state-box-shadow-warning);
}

.mc-pixel-select-state-selected {
  box-shadow: var(--mc-state-box-shadow-selected);
}

/* disabled */

.mc-pixel-select-trigger:disabled {
  cursor: not-allowed;
}

.mc-pixel-select-trigger.mc-pixel-select-appearance-light:disabled {
  color: white;
  background-color: var(--mc-core-grey-3);
}

.mc-pixel-select-trigger.mc-pixel-select-appearance-dark:disabled {
  background-color: var(--mc-core-grey-5);
}

/* ---------------- 弹出面板 ---------------- */

.mc-pixel-select-panel {
  position: absolute;
  top: calc(100% + 2px);
  left: 0;
  z-index: 60;
  box-sizing: border-box;
  width: 100%;
  min-width: 120px;
  margin: 0;
  padding: 2px 0;
  list-style: none;
  overflow-y: auto;
  border-style: solid;
  border-width: 2px;
  border-radius: 0;
  font-family: var(--font-pixel-12-mono);
  font-size: var(--mc-medium-font-size);
  box-shadow: 0 6px 0 rgba(0, 0, 0, 0.35);
}

.mc-pixel-select-panel.mc-pixel-select-appearance-light {
  color: var(--mc-core-grey-6);
  background: var(--mc-core-grey-1);
  border-color: var(--mc-core-grey-3);
}

.mc-pixel-select-panel.mc-pixel-select-appearance-dark {
  color: var(--mc-core-grey-1);
  background: var(--mc-core-grey-5);
  border-color: var(--mc-core-grey-3);
}

.mc-pixel-select-option {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  cursor: pointer;
  user-select: none;
}

.mc-pixel-select-check {
  width: 1em;
  flex: 0 0 auto;
  opacity: 0;
}

.mc-pixel-select-option.is-selected .mc-pixel-select-check {
  opacity: 1;
  color: var(--mc-core-green-4);
}

/* 悬停/键盘高亮：浅色用浅一档，深色用深一档，保证对比度 */

.mc-pixel-select-panel.mc-pixel-select-appearance-light
  .mc-pixel-select-option.is-active {
  background: var(--mc-core-grey-3);
}

.mc-pixel-select-panel.mc-pixel-select-appearance-dark
  .mc-pixel-select-option.is-active {
  background: var(--mc-core-grey-6);
}

.mc-pixel-select-option.is-disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.mc-pixel-select-empty {
  padding: 6px 8px;
  opacity: 0.6;
}
.mc-pixel-select-group-options { padding: 0; margin: 0; list-style: none; }
.mc-pixel-select-group-label { padding: 8px 10px 4px; font-size: .85em; font-weight: bold; opacity: .7; }
</style>
