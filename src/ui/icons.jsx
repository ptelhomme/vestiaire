// Pictogrammes au trait, 20 px, dessinés pour l'application.
const P = {
  accueil: 'M3 10.5 10 4l7 6.5M5 9v7h4v-4h2v4h4V9',
  referentiels: 'M4 4h12v12H4zM4 8h12M8 8v8',
  collaborateurs: 'M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-4 8c0-3 2-5 4-5s4 2 4 5M14 9a2.5 2.5 0 1 0 0-5M13.5 12c2 .3 3.5 2 3.5 5',
  imports: 'M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 14v3h12v-3',
  dotations: 'M10 3c-1.2 0-2 .8-2 2h1.5c0-.3.2-.5.5-.5s.5.2.5.5c0 .6-1.3.9-1.3 2.2L3 11.5c-.8.5-.4 1.5.4 1.5h13.2c.8 0 1.2-1 .4-1.5L11 7.6c.3-.5 1-1 1-2.6 0-1.2-.8-2-2-2Z',
  stock: 'M3 7l7-4 7 4v7l-7 4-7-4zM3 7l7 4 7-4M10 11v7',
  restitutions: 'M7 6H13a4 4 0 0 1 0 8H6m1-8L4 9l3 3',
  rapports: 'M4 16V9m4 7V5m4 11v-5m4 5V7',
  administration: 'M10 2.5 16 5v4.5c0 3.8-2.6 6.6-6 8-3.4-1.4-6-4.2-6-8V5z',
  parametres: 'M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM10 2v2.2M10 15.8V18M2 10h2.2M15.8 10H18M4.3 4.3l1.6 1.6M14.1 14.1l1.6 1.6M4.3 15.7l1.6-1.6M14.1 5.9l1.6-1.6',
  manuel: 'M4 4.5C6 3.5 8 3.5 10 5c2-1.5 4-1.5 6-.5v11c-2-1-4-1-6 .5-2-1.5-4-1.5-6-.5zM10 5v10.5',
  apropos: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 9v4.5M10 6.5v.01',
  plus: 'M4 6h12M4 10h12M4 14h12',
  quitter: 'M8 4H5v12h3M12 6.5 15.5 10 12 13.5M15.5 10H8',
}

export function Icon({ name, size = 20 }) {
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || P.apropos} />
    </svg>
  )
}
