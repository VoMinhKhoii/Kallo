import Image from 'next/image';

export function NightField() {
  return (
    <>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-b from-[9rem] from-transparent to-[length:var(--field-solid)] to-kallo-night-field lg:from-[length:max(13rem,8.5vw)]"
      />
      <picture>
        <source
          media="(min-width: 1024px)"
          srcSet="/landing/footer/night-field-wide.avif"
          type="image/avif"
        />
        <source
          srcSet="/landing/footer/night-field-tall.avif"
          type="image/avif"
        />
        <Image
          alt=""
          className="-z-10 object-cover object-[52%_0] lg:object-top dark:brightness-75"
          fill
          src="/landing/footer/night-field-tall.webp"
          unoptimized
        />
      </picture>
    </>
  );
}
