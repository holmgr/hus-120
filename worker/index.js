import html from '../studio/release/index.html';
import compare from '../studio/release/compare.html';
import photos from '../studio/release/sofas.json';
import {designAPI} from './library.js';
import {publicPage} from './public.js';

// Shared interface, private data. No authentication state is interpolated
// into the page or exported inside the standalone walkthrough.
export default {
  async fetch(request,env){
    if(new URL(request.url).pathname==='/api/studio')return designAPI(request,env);
    return publicPage(request,html,compare,photos);
  }
};
