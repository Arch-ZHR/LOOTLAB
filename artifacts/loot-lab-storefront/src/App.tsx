import { Route, Switch, Router as WouterRouter } from "wouter";
import Storefront from "@/pages/Storefront";
import NotFound from "@/pages/not-found";

function App() {
  return <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}><Switch><Route path="/" component={Storefront} /><Route path="/checkout" component={Storefront} /><Route path="/order-success" component={Storefront} /><Route component={NotFound} /></Switch></WouterRouter>;
}

export default App;
