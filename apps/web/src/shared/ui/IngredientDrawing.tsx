import type { ReactNode } from 'react';

interface Drawing {
  tint: string;
  shapes: ReactNode;
}

const NEAR_WHITE = 'var(--color-surface-muted)';

const DRAWINGS: Readonly<Partial<Record<string, Drawing>>> = {
  avocado: {
    tint: 'var(--color-food-avocado)',
    shapes: (
      <>
        <path
          className="fill-food-avocado-skin"
          d="M20 4.5c4.8 0 7.6 4.4 8.6 9.2.9 3.4 4.4 6 4.4 11.3 0 6.4-5.8 10.5-13 10.5S7 31.4 7 25c0-5.3 3.5-7.9 4.4-11.3C12.4 8.9 15.2 4.5 20 4.5z"
        />
        <path
          className="fill-food-avocado"
          stroke="none"
          d="M20 7.5c3.6 0 5.6 3.4 6.4 7.2.8 3.1 3.6 5.2 3.6 9.6 0 4.9-4.6 8.2-10 8.2s-10-3.3-10-8.2c0-4.4 2.8-6.5 3.6-9.6C14.4 10.9 16.4 7.5 20 7.5z"
        />
        <circle className="fill-food-avocado-pit" cx="20" cy="24" r="5.2" />
        <path
          className="stroke-food-glint"
          fill="none"
          strokeWidth="1.5"
          d="M17.6 22.2a2.8 2.8 0 0 1 2.6-1.6"
        />
      </>
    ),
  },
  'brown-rice': {
    tint: 'var(--color-food-brown-rice)',
    shapes: (
      <>
        <ellipse
          className="fill-food-brown-rice"
          cx="15"
          cy="13"
          rx="2.5"
          ry="4.1"
          transform="rotate(30 15 13)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="22.5"
          cy="12"
          rx="2.5"
          ry="4.1"
          transform="rotate(-15 22.5 12)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="29"
          cy="15"
          rx="2.5"
          ry="4.1"
          transform="rotate(50 29 15)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="10"
          cy="19.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(60 10 19.5)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="17"
          cy="19"
          rx="2.5"
          ry="4.1"
          transform="rotate(-20 17 19)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="24"
          cy="19.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(15 24 19.5)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="31.5"
          cy="22"
          rx="2.5"
          ry="4.1"
          transform="rotate(-45 31.5 22)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="8"
          cy="27"
          rx="2.5"
          ry="4.1"
          transform="rotate(20 8 27)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="14.5"
          cy="26"
          rx="2.5"
          ry="4.1"
          transform="rotate(70 14.5 26)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="21"
          cy="25.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(-40 21 25.5)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="27.5"
          cy="26.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(10 27.5 26.5)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="33.5"
          cy="29"
          rx="2.5"
          ry="4.1"
          transform="rotate(55 33.5 29)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="13"
          cy="32"
          rx="2.5"
          ry="4.1"
          transform="rotate(-30 13 32)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="20.5"
          cy="31.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(40 20.5 31.5)"
        />
        <ellipse
          className="fill-food-brown-rice"
          cx="27.5"
          cy="32.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(-70 27.5 32.5)"
        />
      </>
    ),
  },
  'teriyaki-chicken': {
    tint: 'var(--color-food-chicken)',
    shapes: (
      <>
        <path
          className="fill-food-chicken"
          d="M19.5 11c.6-2.9 3.3-4.6 6.2-4.1l3.7.6c3 .5 4.8 3.3 4.2 6.2l-.8 3.9c-.6 2.8-3.4 4.5-6.2 4l-4-.8c-2.8-.6-4.6-3.3-4-6.1z"
        />
        <path
          className="fill-food-chicken"
          d="M6.5 22.8c-.1-3.5 2.3-6.4 5.8-7l4.9-.9c3.2-.5 5.8 2 5.6 5.2l-.3 4.4c-.2 3.3-2.9 5.6-6.2 5.6l-4.3.1c-3 .1-5.4-2.3-5.5-5.3z"
        />
        <path
          className="fill-food-chicken"
          d="M20.8 27.9c.3-3 2.9-5.1 5.9-4.8l3.3.4c3 .4 5 3 4.5 5.9l-.5 3.1c-.5 2.8-3.1 4.6-5.9 4.2l-3.5-.5c-2.8-.4-4.6-2.9-4.3-5.6z"
        />
        <path
          className="stroke-food-chicken-glaze"
          fill="none"
          strokeWidth="2"
          d="M22.8 10.6c.5-1.4 1.8-2.2 3.3-2M9.8 21.6c.6-1.8 2.1-2.9 4-3.2M24 27.6c.4-1.4 1.6-2.2 3-2.1"
        />
        <path
          className="stroke-food-chicken-glaze"
          fill="none"
          strokeWidth="1.4"
          d="M30.6 12.4l-.3 1.6M18.6 20.6l-.2 1.8M31.4 29.2l-.3 1.4"
        />
      </>
    ),
  },
  cucumber: {
    tint: 'var(--color-food-cucumber)',
    shapes: (
      <>
        <circle className="fill-food-cucumber-skin" cx="20" cy="20" r="14" />
        <circle className="fill-food-cucumber" stroke="none" cx="20" cy="20" r="11.6" />
        <circle className="fill-food-cucumber-core" stroke="none" cx="20" cy="20" r="6.4" />
        <ellipse
          className="fill-food-cucumber-seed"
          stroke="none"
          cx="24.00"
          cy="20.00"
          rx="1.1"
          ry="2.1"
          transform="rotate(90 24.00 20.00)"
        />
        <ellipse
          className="fill-food-cucumber-seed"
          stroke="none"
          cx="22.00"
          cy="23.46"
          rx="1.1"
          ry="2.1"
          transform="rotate(150 22.00 23.46)"
        />
        <ellipse
          className="fill-food-cucumber-seed"
          stroke="none"
          cx="18.00"
          cy="23.46"
          rx="1.1"
          ry="2.1"
          transform="rotate(210 18.00 23.46)"
        />
        <ellipse
          className="fill-food-cucumber-seed"
          stroke="none"
          cx="16.00"
          cy="20.00"
          rx="1.1"
          ry="2.1"
          transform="rotate(270 16.00 20.00)"
        />
        <ellipse
          className="fill-food-cucumber-seed"
          stroke="none"
          cx="18.00"
          cy="16.54"
          rx="1.1"
          ry="2.1"
          transform="rotate(330 18.00 16.54)"
        />
        <ellipse
          className="fill-food-cucumber-seed"
          stroke="none"
          cx="22.00"
          cy="16.54"
          rx="1.1"
          ry="2.1"
          transform="rotate(390 22.00 16.54)"
        />
      </>
    ),
  },
  edamame: {
    tint: 'var(--color-food-edamame)',
    shapes: (
      <>
        <path
          className="fill-food-edamame"
          d="M5.5 25.5c1.5-5.5 7.5-8.5 13-9.5 5.5-1 10.5-3.5 14-7.5 2 6.5-2.5 13.5-9.5 16.5-6 2.5-12.5 3.5-17.5.5z"
        />
        <circle className="fill-food-edamame-bean" strokeWidth="1.2" cx="12.5" cy="23.6" r="3.5" />
        <circle className="fill-food-edamame-bean" strokeWidth="1.2" cx="19.4" cy="21" r="3.7" />
        <circle className="fill-food-edamame-bean" strokeWidth="1.2" cx="26" cy="17.6" r="3.4" />
        <path fill="none" d="M5.5 25.5 3 27" />
      </>
    ),
  },
  'pickled-ginger': {
    tint: 'var(--color-food-ginger)',
    shapes: (
      <>
        <path
          className="fill-food-ginger"
          transform="rotate(-38 20 32)"
          d="M20 32C14.5 28 13.5 19 17.5 12.5c1.6-.6 3.4-.6 5 0C26.5 19 25.5 28 20 32z"
        />
        <path
          className="fill-food-ginger"
          transform="rotate(38 20 32)"
          d="M20 32C14.5 28 13.5 19 17.5 12.5c1.6-.6 3.4-.6 5 0C26.5 19 25.5 28 20 32z"
        />
        <path
          className="fill-food-ginger-light"
          transform="rotate(0 20 32)"
          d="M20 32C14.5 28 13.5 19 17.5 12.5c1.6-.6 3.4-.6 5 0C26.5 19 25.5 28 20 32z"
        />
        <path
          className="stroke-food-glint"
          fill="none"
          strokeWidth="1.4"
          d="M18.2 16.5c-1 2.5-1 5.5 0 8"
        />
      </>
    ),
  },
  'mixed-greens': {
    tint: 'var(--color-food-greens)',
    shapes: (
      <>
        <path className="fill-food-greens" d="M8 32C7 20 14 10 28 7.5c1 13.5-6.5 22.5-20 24.5z" />
        <path fill="none" strokeWidth="1.2" d="M8 32 24 13" />
        <path
          className="fill-food-greens-light"
          d="M13 33.5c4-10 12-15.5 22-14.5-2 9.5-10 15.5-22 14.5z"
        />
        <path fill="none" strokeWidth="1.2" d="M13 33.5 30 22.5" />
      </>
    ),
  },
  mango: {
    tint: 'var(--color-food-mango)',
    shapes: (
      <>
        <path className="fill-food-mango" d="M20 8l6.5 3.25v6.5l-6.5 3.25l-6.5 -3.25v-6.5z" />
        <path className="fill-food-shine" stroke="none" d="M20 8l6.5 3.25l-6.5 3.25l-6.5 -3.25z" />
        <path className="fill-food-shade" stroke="none" d="M20 14.5l6.5 -3.25v6.5l-6.5 3.25z" />
        <path fill="none" d="M13.5 11.25L20 14.5l6.5 -3.25M20 14.5v6.5" />
        <path className="fill-food-mango" d="M13.5 19l6.5 3.25v6.5l-6.5 3.25l-6.5 -3.25v-6.5z" />
        <path
          className="fill-food-shine"
          stroke="none"
          d="M13.5 19l6.5 3.25l-6.5 3.25l-6.5 -3.25z"
        />
        <path className="fill-food-shade" stroke="none" d="M13.5 25.5l6.5 -3.25v6.5l-6.5 3.25z" />
        <path fill="none" d="M7 22.25L13.5 25.5l6.5 -3.25M13.5 25.5v6.5" />
        <path className="fill-food-mango" d="M26.5 19l6.5 3.25v6.5l-6.5 3.25l-6.5 -3.25v-6.5z" />
        <path
          className="fill-food-shine"
          stroke="none"
          d="M26.5 19l6.5 3.25l-6.5 3.25l-6.5 -3.25z"
        />
        <path className="fill-food-shade" stroke="none" d="M26.5 25.5l6.5 -3.25v6.5l-6.5 3.25z" />
        <path fill="none" d="M20 22.25L26.5 25.5l6.5 -3.25M26.5 25.5v6.5" />
      </>
    ),
  },
  'spicy-mayo': {
    tint: 'var(--color-food-mayo)',
    shapes: (
      <>
        <path fill="none" strokeWidth="6.6" d="M5.5 14c3-4 5.5 4 9 0s5.5-4 9 0 5.5 4 9 0" />
        <path
          className="stroke-food-mayo"
          fill="none"
          strokeWidth="3.6"
          d="M5.5 14c3-4 5.5 4 9 0s5.5-4 9 0 5.5 4 9 0"
        />
        <path fill="none" strokeWidth="6.6" d="M7 25c3-4 5.5 4 9 0s5.5-4 9 0 5.5 4 9 0" />
        <path
          className="stroke-food-mayo"
          fill="none"
          strokeWidth="3.6"
          d="M7 25c3-4 5.5 4 9 0s5.5-4 9 0 5.5 4 9 0"
        />
        <circle className="fill-food-chili" stroke="none" cx="12" cy="19.5" r="1.1" />
        <circle className="fill-food-chili" stroke="none" cx="21" cy="19" r="1" />
        <circle className="fill-food-chili" stroke="none" cx="29" cy="20" r="1.1" />
        <circle className="fill-food-chili" stroke="none" cx="17" cy="31" r="1" />
        <circle className="fill-food-chili" stroke="none" cx="26" cy="31.5" r="1.1" />
      </>
    ),
  },
  'crispy-onion': {
    tint: 'var(--color-food-onion)',
    shapes: (
      <>
        <ellipse
          fill="none"
          strokeWidth="6"
          cx="14"
          cy="16.5"
          rx="7.2"
          ry="5.4"
          transform="rotate(-20 14 16.5)"
        />
        <ellipse
          className="stroke-food-onion"
          fill="none"
          strokeWidth="3.2"
          cx="14"
          cy="16.5"
          rx="7.2"
          ry="5.4"
          transform="rotate(-20 14 16.5)"
        />
        <ellipse
          fill="none"
          strokeWidth="6"
          cx="26"
          cy="19.5"
          rx="7.4"
          ry="5.4"
          transform="rotate(25 26 19.5)"
        />
        <ellipse
          className="stroke-food-onion"
          fill="none"
          strokeWidth="3.2"
          cx="26"
          cy="19.5"
          rx="7.4"
          ry="5.4"
          transform="rotate(25 26 19.5)"
        />
        <ellipse
          fill="none"
          strokeWidth="6"
          cx="19"
          cy="27.5"
          rx="8"
          ry="5.4"
          transform="rotate(5 19 27.5)"
        />
        <ellipse
          className="stroke-food-onion"
          fill="none"
          strokeWidth="3.2"
          cx="19"
          cy="27.5"
          rx="8"
          ry="5.4"
          transform="rotate(5 19 27.5)"
        />
      </>
    ),
  },
  ponzu: {
    tint: 'var(--color-food-ponzu)',
    shapes: (
      <>
        <path
          className="fill-food-ponzu"
          d="M16 5c4 6 9.5 11 9.5 17.5a9.5 9.5 0 0 1-19 0C6.5 16 12 11 16 5z"
        />
        <path
          className="stroke-food-glint"
          fill="none"
          strokeWidth="2"
          d="M10.8 22.5c0-2.5 1-4.5 2.5-6.5"
        />
        <circle className="fill-food-citrus" cx="28" cy="28.5" r="7" />
        <circle className="fill-food-citrus-light" stroke="none" cx="28" cy="28.5" r="5.3" />
        <path
          className="stroke-food-citrus"
          fill="none"
          strokeWidth="1.2"
          d="M28 23.2v10.6M23.4 25.85l9.2 5.3M23.4 31.15l9.2-5.3"
        />
      </>
    ),
  },
  rice: {
    tint: NEAR_WHITE,
    shapes: (
      <>
        <ellipse
          className="fill-food-rice"
          cx="16"
          cy="12.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(-25 16 12.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="23.5"
          cy="12"
          rx="2.5"
          ry="4.1"
          transform="rotate(20 23.5 12)"
        />
        <ellipse
          className="fill-food-rice"
          cx="10.5"
          cy="19"
          rx="2.5"
          ry="4.1"
          transform="rotate(-55 10.5 19)"
        />
        <ellipse
          className="fill-food-rice"
          cx="17.5"
          cy="18.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(5 17.5 18.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="24.5"
          cy="18.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(35 24.5 18.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="31"
          cy="20.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(65 31 20.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="8.5"
          cy="26.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(-75 8.5 26.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="15"
          cy="25.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(-15 15 25.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="21.5"
          cy="25"
          rx="2.5"
          ry="4.1"
          transform="rotate(25 21.5 25)"
        />
        <ellipse
          className="fill-food-rice"
          cx="28"
          cy="25.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(-30 28 25.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="33.5"
          cy="28"
          rx="2.5"
          ry="4.1"
          transform="rotate(80 33.5 28)"
        />
        <ellipse
          className="fill-food-rice"
          cx="12.5"
          cy="31.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(70 12.5 31.5)"
        />
        <ellipse
          className="fill-food-rice"
          cx="20"
          cy="31"
          rx="2.5"
          ry="4.1"
          transform="rotate(-60 20 31)"
        />
        <ellipse
          className="fill-food-rice"
          cx="27"
          cy="31.5"
          rx="2.5"
          ry="4.1"
          transform="rotate(15 27 31.5)"
        />
      </>
    ),
  },
  salmon: {
    tint: 'var(--color-food-salmon)',
    shapes: (
      <>
        <path className="fill-food-salmon" d="M20 9l12 6v12l-12 6l-12 -6v-12z" />
        <path className="fill-food-shine" stroke="none" d="M20 9l12 6l-12 6l-12 -6z" />
        <path className="fill-food-shade" stroke="none" d="M20 21l12 -6v12l-12 6z" />
        <path
          className="stroke-food-salmon-fat"
          strokeWidth="1.8"
          fill="none"
          d="M9.5 19.8l9 4.5M9.5 24.3l9 4.5M21.5 24.3l9-4.5M21.5 28.8l9-4.5M14.8 17.6l10.4-5.2"
        />
        <path fill="none" d="M8 15L20 21l12 -6M20 21v12" />
      </>
    ),
  },
  'seaweed-salad': {
    tint: 'var(--color-food-seaweed)',
    shapes: (
      <>
        <path fill="none" strokeWidth="5" d="M8 31c2-4-1-7 1.5-11s-.5-7 1.5-10" />
        <path fill="none" strokeWidth="5" d="M14 32c2-4-1-8 1.5-12s0-7 2-10" />
        <path fill="none" strokeWidth="5" d="M20 32c2-4-1-8 1.5-12s0-7 2-10.5" />
        <path fill="none" strokeWidth="5" d="M26 32c2-4-1-8 1.5-12s0-7 2-10" />
        <path fill="none" strokeWidth="5" d="M32 31c2-4-1-7 1.5-11s-.5-7 1.5-9" />
        <path
          className="stroke-food-seaweed"
          fill="none"
          strokeWidth="2.2"
          d="M8 31c2-4-1-7 1.5-11s-.5-7 1.5-10"
        />
        <path
          className="stroke-food-seaweed-light"
          fill="none"
          strokeWidth="2.2"
          d="M14 32c2-4-1-8 1.5-12s0-7 2-10"
        />
        <path
          className="stroke-food-seaweed"
          fill="none"
          strokeWidth="2.2"
          d="M20 32c2-4-1-8 1.5-12s0-7 2-10.5"
        />
        <path
          className="stroke-food-seaweed-light"
          fill="none"
          strokeWidth="2.2"
          d="M26 32c2-4-1-8 1.5-12s0-7 2-10"
        />
        <path
          className="stroke-food-seaweed"
          fill="none"
          strokeWidth="2.2"
          d="M32 31c2-4-1-7 1.5-11s-.5-7 1.5-9"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(12 16) rotate(30)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(23.5 20) rotate(-20)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(29 13) rotate(50)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
      </>
    ),
  },
  sesame: {
    tint: 'var(--color-food-sesame)',
    shapes: (
      <>
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(11 12) rotate(-30)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame-dark"
          strokeWidth="1.2"
          transform="translate(20 8.5) rotate(15)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(29 12.5) rotate(40)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(14 21) rotate(70)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame-dark"
          strokeWidth="1.2"
          transform="translate(24 19.5) rotate(-20)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(32 24) rotate(10)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame-dark"
          strokeWidth="1.2"
          transform="translate(9.5 29.5) rotate(-50)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(19 30) rotate(30)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
        <path
          className="fill-food-sesame"
          strokeWidth="1.2"
          transform="translate(28 32) rotate(-70)"
          d="M0-3.6c1.9 1 2.4 4.2 0 6.4-2.4-2.2-1.9-5.4 0-6.4z"
        />
      </>
    ),
  },
  shoyu: {
    tint: 'var(--color-food-shoyu)',
    shapes: (
      <>
        <path
          className="fill-food-shoyu"
          d="M16.5 9.5h7v3c2.5 1.5 4.5 3.5 4.5 7v12a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3v-12c0-3.5 2-5.5 4.5-7z"
        />
        <path
          className="fill-food-shoyu-cap"
          d="M16 5.5h8a1.5 1.5 0 0 1 1.5 1.5v2.5h-11V7A1.5 1.5 0 0 1 16 5.5z"
        />
        <path className="fill-food-shoyu-cap" d="M18.8 5.5V3h2.4v2.5" />
        <rect className="fill-food-label" x="14.5" y="21" width="11" height="8" rx="1.5" />
        <path
          className="fill-food-shoyu"
          d="M33 26c1.4 1.9 2.3 3.2 2.3 4.3a2.3 2.3 0 0 1-4.6 0c0-1.1.9-2.4 2.3-4.3z"
        />
      </>
    ),
  },
  shrimp: {
    tint: 'var(--color-food-shrimp)',
    shapes: (
      <>
        <path
          fill="none"
          strokeWidth="9.5"
          d="M27 10.5C20 7 11.5 10 10.8 18c-.6 6.8 4.5 11.3 11 10.6"
        />
        <path
          className="stroke-food-shrimp"
          fill="none"
          strokeWidth="6.5"
          d="M27 10.5C20 7 11.5 10 10.8 18c-.6 6.8 4.5 11.3 11 10.6"
        />
        <path
          fill="none"
          strokeWidth="1.2"
          d="M19.7 6.6l.4 5M12.2 9.9l3 3.4M8.4 18h4.6M12.1 27.8l3-3.4"
        />
        <path className="fill-food-shrimp-tail" d="M21.5 28.5l6.5-3.5 1.5 4-1.5 4.2z" />
        <circle className="fill-current" stroke="none" cx="27.6" cy="9.6" r="1" />
        <path
          fill="none"
          strokeWidth="1.2"
          d="M29.5 8.5c2.5-2.5 5-3 7.5-2.5M30 10.5c3-1.5 5.5-1 7 0"
        />
      </>
    ),
  },
  'tempura-flakes': {
    tint: 'var(--color-food-tempura)',
    shapes: (
      <>
        <path className="fill-food-tempura" d="M6 21l5.5-6 6 2.5-1.5 6.5-7 1.5z" />
        <path className="fill-food-tempura" d="M19 11.5l7.5-2.5 4.5 5-5 4-6-1.5z" />
        <path className="fill-food-tempura" d="M18 25l7-4 7 3.5-3 6.5-8.5-.5z" />
        <path className="fill-food-tempura" d="M7.5 31l5-2.5 3 3.5-4.5 2z" />
        <path
          className="stroke-food-glint"
          fill="none"
          strokeWidth="1.4"
          d="M10 19.5l2.5-2.7M22 12.3l3-1M22.5 26.3l3.5-1.8"
        />
      </>
    ),
  },
  tofu: {
    tint: NEAR_WHITE,
    shapes: (
      <>
        <path className="fill-food-tofu" d="M26 7.5l7.5 3.75v7.5l-7.5 3.75l-7.5 -3.75v-7.5z" />
        <path
          className="fill-food-shine"
          stroke="none"
          d="M26 7.5l7.5 3.75l-7.5 3.75l-7.5 -3.75z"
        />
        <path className="fill-food-shade" stroke="none" d="M26 15l7.5 -3.75v7.5l-7.5 3.75z" />
        <path fill="none" d="M18.5 11.25L26 15l7.5 -3.75M26 15v7.5" />
        <path className="fill-food-tofu" d="M16 14.5l9.5 4.75v9.5l-9.5 4.75l-9.5 -4.75v-9.5z" />
        <path
          className="fill-food-shine"
          stroke="none"
          d="M16 14.5l9.5 4.75l-9.5 4.75l-9.5 -4.75z"
        />
        <path className="fill-food-shade" stroke="none" d="M16 24l9.5 -4.75v9.5l-9.5 4.75z" />
        <path fill="none" d="M6.5 19.25L16 24l9.5 -4.75M16 24v9.5" />
      </>
    ),
  },
  tuna: {
    tint: 'var(--color-food-tuna)',
    shapes: (
      <>
        <path className="fill-food-tuna" d="M20 9l12 6v12l-12 6l-12 -6v-12z" />
        <path className="fill-food-shine" stroke="none" d="M20 9l12 6l-12 6l-12 -6z" />
        <path className="fill-food-shade" stroke="none" d="M20 21l12 -6v12l-12 6z" />
        <path fill="none" d="M8 15L20 21l12 -6M20 21v12" />
      </>
    ),
  },
};

const FALLBACK: Drawing = {
  tint: NEAR_WHITE,
  shapes: (
    <>
      <path className="fill-food-rice" d="M11 19c1-4.4 4.6-7 9-7s8 2.6 9 7z" />
      <path className="fill-food-sesame" d="M7 19h26c0 7.2-5.8 13-13 13S7 26.2 7 19z" />
    </>
  ),
};

export function IngredientDrawing({
  slug,
  tinted = false,
  className = 'size-14',
}: {
  slug: string;
  tinted?: boolean;
  className?: string;
}) {
  const { tint, shapes } = (Object.hasOwn(DRAWINGS, slug) ? DRAWINGS[slug] : undefined) ?? FALLBACK;
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center rounded-full bg-food-plate ${className}`}
    >
      {tinted ? (
        <span className="absolute inset-0 rounded-full opacity-24" style={{ background: tint }} />
      ) : null}
      <svg
        viewBox="0 0 40 40"
        focusable="false"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="relative size-10 text-food-outline"
      >
        {shapes}
      </svg>
    </span>
  );
}
