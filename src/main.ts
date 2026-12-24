import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import './app.css';
import { mount } from 'svelte';
import Root from './Root.svelte';

mount(Root, { target: document.getElementById('app')! });
