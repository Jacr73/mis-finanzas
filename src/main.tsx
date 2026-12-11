import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { iniciar } from './tienda';
import './estilos.css';

registerSW({ immediate: true });
iniciar();
render(<App />, document.getElementById('app')!);
