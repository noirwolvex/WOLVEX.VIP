import React from 'react';
import './noir-rust-section.css';

const rustUseCases = [
  {
    number: '01',
    icon: '⌘',
    title: 'Operating Systems & Kernels',
    description: 'Writing core system components, operating-system infrastructure, and performance-critical kernel code.',
  },
  {
    number: '02',
    icon: '◉',
    title: 'WebAssembly (Wasm)',
    description: 'Compiling high-speed Rust code to WebAssembly for efficient workloads that run directly in modern browsers.',
  },
  {
    number: '03',
    icon: '⇄',
    title: 'Backend Services & APIs',
    description: 'Powering fast network servers, APIs, and microservices with strong concurrency and low runtime overhead.',
  },
  {
    number: '04',
    icon: '›_',
    title: 'Command Line Tools',
    description: 'Building ultra-fast terminal utilities with native performance, similar to tools such as ripgrep.',
  },
  {
    number: '05',
    icon: '✦',
    title: 'Game Engines',
    description: 'Developing performance-critical rendering, simulation, game logic, and engine infrastructure.',
  },
];

export default function NoirRustSection() {
  return (
    <section className="noir-rust-section" aria-labelledby="noir-rust-title">
      <div className="noir-rust-orbit noir-rust-orbit-one" aria-hidden="true" />
      <div className="noir-rust-orbit noir-rust-orbit-two" aria-hidden="true" />

      <div className="noir-rust-heading">
        <div className="noir-rust-mark" aria-hidden="true">RS</div>
        <div>
          <span className="noir-rust-eyebrow">NOIR / CORE ENGINE</span>
          <h2 id="noir-rust-title">RUST</h2>
          <p>Memory Safety <span>•</span> No Garbage Collector <span>•</span> Speed</p>
        </div>
      </div>

      <div className="noir-rust-rule" aria-hidden="true">
        <span />
        <i />
        <span />
      </div>

      <div className="noir-rust-grid">
        {rustUseCases.map((item) => (
          <article className="noir-rust-card" key={item.number}>
            <div className="noir-rust-card-glow" aria-hidden="true" />
            <div className="noir-rust-card-top">
              <span>{item.number}</span>
              <strong>{item.icon}</strong>
            </div>
            <div className="noir-rust-card-body">
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>
            <div className="noir-rust-card-footer">
              <span>RUST CORE</span>
              <span className="noir-rust-card-line" />
              <span>SAFE / FAST</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
