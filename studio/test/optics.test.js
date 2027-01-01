import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {projectedArea,reflectionFrame,prioritise} from '../src/optics.js';

function pane(x,y,z,w=1,h=1,kind='window'){
  const o=new T.Object3D();
  o.position.set(x,y,z);o.userData.reflect={w,h,kind};
  o.updateMatrixWorld();return o;
}
const lens=new T.PerspectiveCamera(54,1,.04,130);
lens.updateMatrixWorld();

test('The reflection starts on the glass, including tilted appliance doors and scaled screens',()=>{
  const q=pane(-.53,1.33,-2.14,.636,.88,'appliance');
  q.rotation.set(.365,-.53,.1,'YXZ');q.scale.set(.73,.81,.725);q.updateMatrixWorld();
  const camera=new T.PerspectiveCamera();
  const eye=q.localToWorld(new T.Vector3(-.2,.7,1.12));
  assert.ok(reflectionFrame(q,eye,camera));
  for(const [a,b] of [[-.5,.5],[.5,-.5],[-.5,-.5],[.5,.5]]){
    const point=q.localToWorld(new T.Vector3(.636*a,.88*b,0)).project(camera);
    assert.ok(Math.abs(point.x+a*2)<.00001&&Math.abs(point.y-b*2)<.00001);
    assert.ok(point.z< -1);
  }
  assert.ok(q.localToWorld(new T.Vector3(0,0,.03)).project(camera).z> -1);
  assert.equal(reflectionFrame(q,q.localToWorld(new T.Vector3(0,0,-1)),camera),false);
});
test('A large visible mirror outranks an edge sliver and panes facing away use no slot',()=>{
  const mirror=pane(0,0,-2.5,1.8,1.5,'vanity'),sliver=pane(.79,0,-1,.6,1);
  const hidden=pane(0,0,2.4),back=pane(0,0,-1.6);
  back.rotation.y=Math.PI;back.updateMatrixWorld();
  const big=projectedArea(mirror,lens),small=projectedArea(sliver,lens);
  assert.ok(big>.3&&small>0&&small<.03);
  assert.ok(prioritise('vanity',big)>prioritise('window',small));
  assert.equal(projectedArea(hidden,lens),0);
  assert.equal(projectedArea(back,lens),0);
  assert.equal(projectedArea(pane(3,0,-1),lens),0);
  assert.equal(projectedArea(pane(0,0,-.8,4,4),lens),1);
});
