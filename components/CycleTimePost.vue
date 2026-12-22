<script setup>
import littlesLaw from '../assets/images/cycle-time/littles-law.png'
import throughputComparison from '../assets/images/cycle-time/throughput-comparison.png'
</script>

<template>
  <h2>[Op Ed] Cycle Time is the Wrong KPI</h2>

  <p>I believe keeping Cycle Time Reduction as Engineering's 2027 KPI is a mistake. Throughput is the more accurate measure of the value we deliver to the business. In the pre-agentic era, cycle time was an effective indicator of throughput. That is no longer the case, and optimizing for <em>cycle time alone</em> incentivizes inefficiency.</p>

  <h3>Throughput as a Measure of Value</h3>

  <p>At the end of the day, our contribution as engineers is summed up by the changes we make to the system: new features, improvements, bug fixes, security/maintenance tasks, etc. This is the value we provide to the business. Only in rare cases/emergencies does the delivery speed of any given task affect the bottom line. At a macro level, our teams are the most productive when throughput is high.</p>

  <h3>Cycle Time as an Indicator of Throughput</h3>

  <p>Before agents, a task could only progress at the speed of human work. Reducing cycle time required us to become more efficient--producing more output for the same amount of time. Cycle time reduction <em>directly translated</em> to improved throughput volume.</p>

  <p>Agentic engineering changed all that. As Gary said in March, we have all become managers of our own agentic teams. It has now become our job to decide when and where we spend our human time and attention, delegating the rest to our agents. That delegation breaks the relationship between cycle time and throughput.</p>

  <h3>Throughput in the Agentic Era</h3>

  <p>Imagine I am overseeing 4 tasks in parallel. Even if juggling those tasks causes my average cycle to double, my total throughput has still increased by 100%, meaning I've released twice as many features and produced twice as much value in the same amount of time, despite my bad KPI numbers.</p>

  <p>Cycle time measures how fast we finish one thing. Throughput measures how much we finish, period. Agents have decoupled the two.</p>

  <h3>Little’s Law</h3>

  <p><a href="https://www.bagile.co.uk/blog/littles-law-understand-your-process">Little’s Law</a> has been the guiding principle the Agile/Kanban teams long before agents joined the scenes. It’s definition of throughput puts</p>

  <figure>
    <img :src="littlesLaw" width="1250" height="192"
      alt="Average throughput equals average work in progress divided by average cycle time.">
  </figure>

  <p>Earlier, we saw that in the pre-agentic era, cycle time was a direct indicator of throughput because the Work In Progress was a constant ~1 per team member. The agentic era unlocks a second lever to pull. To increase throughput, we can either reduce cycle time <em>or work on more things at once.</em></p>

  <h3>My Main Worry</h3>

  <p>If all our focus is optimizing for cycle time, it will inevitably come at the cost of throughput. In that world, I'm incentivized to only take on one task at a time and micromanage every decision the agent makes. I may even be able to shave 25% off the total cycle time--a huge success from a KPI standpoint! However, if I'm never able to take advantage of parallel agent work, I improve my throughput by 33% at best. I'm not utilizing the tool to its full potential, and I'm leaving the potential 100% throughput increase on the table.</p>

  <figure>
    <img :src="throughputComparison" width="1828" height="1079"
      alt="Throughput comparison. Before optimization: 4. Optimizing for cycle time: 5.3, up 33%. Optimizing for throughput: 8, up 100%.">
  </figure>

  <h3>Conclusion</h3>

  <p>If I had to pick the one metric that most closely aligns with my understanding of the value Engineering provides to the company, it is <strong>throughput</strong>. In the agentic age, the relationship between cycle time and throughput has shifted. If our goal is maximizing throughput, we now have 2 levers to pull: Decreasing cycle time is one method, and increasing parallelism is the other. Cycle time reduction is still a worthwhile goal. Parallelization, in my mind, is a stronger strategy for yielding higher throughput.</p>

  <p>At the end of the day, I don’t think that a Cycle Time KPI will <em>actually</em> lead to worse outcomes than if we were to measure throughput directly (points completed). That system would come with its own inconsistencies and challenges. (What if two teams point things drastically differently? What about the fact that it’s much easier to “game” engineer-set point values than it is to “game” cycle time?) I don’t think there is one perfect answer, and I think measuring cycle time reduction is <em>directionally</em> correct, so I’m by no means wanting to raise a stink about it. I did just want to put my thoughts into words about what we measure and how it may differ from what’s actually important, and so that I can move into 2027 with intentionality.</p>
</template>

<style scoped>
figure { margin: 1em 0 1.25em; }
img { display: block; width: 100%; height: auto; }
</style>
