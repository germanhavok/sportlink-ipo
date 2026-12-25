const isModifiedEvent = (event: React.MouseEvent) => {
  const eventTarget = event.currentTarget;
  const target = eventTarget.getAttribute('target');
  return (
    (target && target !== '_self') ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    (event.nativeEvent && event.nativeEvent.which === 2)
  );
};

export const shouldPreserveDefault = (e: React.MouseEvent<HTMLAnchorElement>) => {
  const { nodeName } = e.currentTarget;
  const isAnchorNodeName = nodeName.toUpperCase() === 'A';
  if (isAnchorNodeName && isModifiedEvent(e)) {
    return true;
  }

  return false;
};
